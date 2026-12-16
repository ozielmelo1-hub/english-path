(function () {
  "use strict";
  var course = window.COURSE_CONFIG || {};
  var adapter = window.courseAdapter;
  var profileKey = "personal-course-profile-" + (course.id || "course");
  var certificateKey = "personal-course-certificate-" + (course.id || "course");
  var dashboardId = "personal-course-dashboard";

  function el(id) { return document.getElementById(id); }
  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") || fallback; }
    catch (error) { return fallback; }
  }
  function progressInfo() {
    var state = adapter && adapter.getState ? adapter.getState() : {};
    var done = adapter && adapter.getCompletedCount ? adapter.getCompletedCount() : ((state.completed || []).length);
    var total = Number(course.totalItems || 1);
    var percent = Math.min(100, Math.round(done / total * 100));
    var score = adapter && adapter.getCertificateScore ? Number(adapter.getCertificateScore() || 0) : Number(state.certificateScore || 0);
    return { state: state, done: done, total: total, percent: percent, score: score };
  }
  function mount() {
    if (!adapter || el(dashboardId)) return;
    var dashboard = document.createElement("section");
    dashboard.id = dashboardId;
    dashboard.className = "sp-dashboard sp-local-dashboard";
    dashboard.setAttribute("aria-label", "Painel pessoal de estudos");
    dashboard.innerHTML =
      '<div class="sp-dashboard-head"><div><div class="sp-kicker">MEU PAINEL PESSOAL</div><h2>Meu progresso de estudos</h2></div><span class="sp-sync ok">Salvo neste celular</span></div>' +
      '<div class="sp-stat-grid">' +
        '<div class="sp-stat"><strong id="sp-done">0</strong><span>Atividades concluídas</span></div>' +
        '<div class="sp-stat"><strong id="sp-percent">0%</strong><span>Progresso do curso</span></div>' +
        '<div class="sp-stat"><strong id="sp-score">—</strong><span>Nota da avaliação final</span></div>' +
      '</div>' +
      '<div class="sp-progress-track"><div class="sp-progress-fill" id="sp-progress-fill"></div></div>' +
      '<div class="sp-profile-row"><label for="sp-student-name">Nome para o certificado</label><div class="sp-profile-controls"><input id="sp-student-name" type="text" maxlength="100" autocomplete="name" placeholder="Digite seu nome completo"><button type="button" class="sp-primary" id="sp-save-name">Salvar nome</button></div></div>' +
      '<div class="sp-certificate" id="sp-certificate-status" aria-live="polite"></div>' +
      '<div class="sp-local-actions"><button type="button" class="sp-secondary" id="sp-backup-download">Baixar cópia de segurança</button><label class="sp-secondary sp-import-label" for="sp-backup-file">Restaurar cópia<input id="sp-backup-file" type="file" accept="application/json,.json" hidden></label></div>' +
      '<p class="sp-dashboard-note">Seu progresso fica salvo neste navegador e neste celular. Baixe uma cópia de segurança de tempos em tempos para não perder seus registros.</p>';
    var home = document.getElementById("view-home");
    if (home) {
      var anchor = home.querySelector(".stats") || home.querySelector(".stats-grid") || home.querySelector(".hero-stats") || home.querySelector("#homeModules");
      if (anchor) {
        if (anchor.id === "homeModules") anchor.insertAdjacentElement("beforebegin", dashboard);
        else anchor.insertAdjacentElement("afterend", dashboard);
      } else {
        home.insertBefore(dashboard, home.firstChild);
      }
    } else {
      var main = document.querySelector("main.wrap") || document.querySelector("main");
      var top = main && main.querySelector(".topgrid");
      if (top) top.insertAdjacentElement("afterend", dashboard);
      else if (main) main.insertBefore(dashboard, main.firstChild);
    }
    var savedName = localStorage.getItem(profileKey) || "";
    el("sp-student-name").value = savedName;
    el("sp-save-name").addEventListener("click", function () {
      var name = el("sp-student-name").value.trim();
      if (name.length < 3) {
        showNotice("Digite seu nome completo para usar no certificado.", "error");
        return;
      }
      localStorage.setItem(profileKey, name);
      showNotice("Nome salvo neste celular.", "success");
    });
    el("sp-backup-download").addEventListener("click", exportBackup);
    el("sp-backup-file").addEventListener("change", importBackup);
    updateDashboard();
  }
  function showNotice(message, kind) {
    var node = el("sp-local-notice");
    if (!node) {
      node = document.createElement("p");
      node.id = "sp-local-notice";
      node.className = "sp-local-notice";
      var dashboard = el(dashboardId);
      if (dashboard) dashboard.insertBefore(node, dashboard.querySelector(".sp-dashboard-note"));
    }
    node.textContent = message;
    node.className = "sp-local-notice" + (kind ? " " + kind : "");
  }
  function updateDashboard() {
    if (!el(dashboardId)) return;
    var info = progressInfo();
    el("sp-done").textContent = info.done + " / " + info.total;
    el("sp-percent").textContent = info.percent + "%";
    el("sp-score").textContent = info.score ? info.score + "%" : "—";
    el("sp-progress-fill").style.width = info.percent + "%";
    renderCertificateStatus(info);
  }
  function renderCertificateStatus(info) {
    var node = el("sp-certificate-status");
    if (!node) return;
    var certificate = readJson(certificateKey, null);
    if (certificate) {
      node.innerHTML = '<strong>Certificado pessoal disponível</strong><br>Nome: ' + escapeHtml(certificate.student_name) +
        '<br>Nota final: ' + Number(certificate.final_score).toFixed(1) + '%' +
        '<br><button type="button" class="sp-primary" id="sp-download-certificate">Baixar certificado em PDF</button>';
      el("sp-download-certificate").addEventListener("click", function () { downloadCertificate(certificate); });
      return;
    }
    if (info.done >= info.total && info.score >= 70) {
      node.innerHTML = '<strong>Parabéns! Você cumpriu os requisitos.</strong><br>Concluiu todas as atividades e alcançou pelo menos 70% na avaliação final.<br><button type="button" class="sp-primary" id="sp-issue-certificate">Gerar meu certificado em PDF</button>';
      el("sp-issue-certificate").addEventListener("click", issueCertificate);
    } else {
      node.textContent = "Certificado liberado após concluir " + info.total + " atividades e alcançar pelo menos 70% na avaliação final. Progresso atual: " + info.done + "/" + info.total + "; nota final: " + (info.score ? info.score + "%" : "ainda não realizada") + ".";
    }
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char];
    });
  }
  function exportBackup() {
    var backup = {
      app: "personal-course-backup",
      version: 1,
      courseId: course.id,
      exportedAt: new Date().toISOString(),
      studentName: localStorage.getItem(profileKey) || "",
      state: adapter.getState(),
      certificate: readJson(certificateKey, null)
    };
    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = (course.id || "curso") + "-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showNotice("Cópia de segurança baixada. Guarde o arquivo em local seguro.", "success");
  }
  function importBackup(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var backup = JSON.parse(reader.result);
        if (!backup || backup.app !== "personal-course-backup" || backup.courseId !== course.id ||
            !backup.state || !Array.isArray(backup.state.completed)) {
          throw new Error("Este arquivo não corresponde a este curso.");
        }
        if (!window.confirm("Restaurar esta cópia? O progresso atual deste curso será substituído.")) return;
        adapter.setState(backup.state);
        if (backup.studentName) {
          localStorage.setItem(profileKey, backup.studentName);
          el("sp-student-name").value = backup.studentName;
        }
        if (backup.certificate) localStorage.setItem(certificateKey, JSON.stringify(backup.certificate));
        else localStorage.removeItem(certificateKey);
        updateDashboard();
        showNotice("Cópia restaurada com sucesso.", "success");
      } catch (error) {
        showNotice(error.message || "Não foi possível ler esse arquivo.", "error");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  }
  function issueCertificate() {
    var info = progressInfo();
    if (info.done < info.total || info.score < 70) {
      showNotice("Os requisitos para o certificado ainda não foram alcançados.", "error");
      return;
    }
    var name = el("sp-student-name").value.trim();
    if (name.length < 3) {
      showNotice("Digite e salve seu nome completo antes de gerar o certificado.", "error");
      el("sp-student-name").focus();
      return;
    }
    var code = "PESSOAL-" + String(course.id || "CURSO").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) + "-" +
      new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
    var certificate = {
      student_name: name,
      course_id: course.id,
      course_title: course.title || "Curso",
      final_score: info.score,
      completed_items: info.done,
      total_items: info.total,
      certificate_code: code,
      issued_at: new Date().toISOString()
    };
    localStorage.setItem(certificateKey, JSON.stringify(certificate));
    renderCertificateStatus(info);
    downloadCertificate(certificate);
  }
  function downloadCertificate(certificate) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showNotice("O gerador de PDF não carregou. Verifique a conexão e atualize a página.", "error");
      return;
    }
    var doc = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    var date = new Date(certificate.issued_at || Date.now()).toLocaleDateString("pt-BR");
    doc.setDrawColor(198, 166, 107);
    doc.setLineWidth(1.4);
    doc.rect(9, 9, 279, 192);
    doc.setDrawColor(224, 210, 181);
    doc.setLineWidth(.4);
    doc.rect(14, 14, 269, 182);
    doc.setTextColor(23, 43, 77);
    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.text("PLATAFORMA PESSOAL DE ESTUDOS", 148.5, 34, { align: "center" });
    doc.setFontSize(27);
    doc.text("CERTIFICADO DE CONCLUSAO", 148.5, 58, { align: "center" });
    doc.setFont("times", "normal");
    doc.setFontSize(15);
    doc.text("Certificamos que", 148.5, 78, { align: "center" });
    doc.setFont("times", "bold");
    doc.setFontSize(24);
    doc.text(certificate.student_name, 148.5, 96, { align: "center", maxWidth: 238 });
    doc.setFont("times", "normal");
    doc.setFontSize(15);
    doc.text("concluiu o curso", 148.5, 112, { align: "center" });
    doc.setFont("times", "bold");
    doc.setFontSize(19);
    doc.text(certificate.course_title, 148.5, 128, { align: "center", maxWidth: 240 });
    doc.setFont("times", "normal");
    doc.setFontSize(12);
    doc.text("Aproveitamento na avaliacao final: " + Number(certificate.final_score).toFixed(1) + "%", 148.5, 143, { align: "center" });
    doc.text("Conclusao de " + certificate.completed_items + " de " + certificate.total_items + " atividades", 148.5, 153, { align: "center" });
    doc.text("Emitido em " + date, 148.5, 163, { align: "center" });
    doc.setFontSize(9);
    doc.text("Registro pessoal local: " + certificate.certificate_code, 148.5, 177, { align: "center" });
    doc.setFontSize(8);
    doc.text("Documento pessoal de estudo, gerado localmente. Nao equivale a diploma ou certificacao oficial.", 148.5, 187, { align: "center" });
    var filename = (course.id || "curso") + "-certificado-pessoal.pdf";
    doc.save(filename);
    showNotice("Certificado gerado. Você pode baixá-lo novamente quando quiser neste celular.", "success");
  }

  mount();
  window.addEventListener("course:progress-changed", updateDashboard);
  window.addEventListener("storage", function (event) {
    if (event.key === certificateKey || event.key === profileKey) updateDashboard();
  });
  window.PersonalCourse = {
    getProgress: progressInfo,
    exportBackup: exportBackup,
    update: updateDashboard
  };
})();