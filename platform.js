(function () {
  "use strict";
  var cfg = window.SUPABASE_CONFIG || {};
  var course = window.COURSE_CONFIG || {};
  var adapter = window.courseAdapter;
  var client = null;
  var currentUser = null;
  var currentCertificate = null;
  var syncTimer = null;
  var syncing = false;
  var applyingRemote = false;
  var authMode = "signin";
  var lastUserKey = "student-portal-last-user-" + (course.id || "course");

  function el(id) { return document.getElementById(id); }
  function isConfigured() {
    return !!(cfg.url && cfg.publishableKey && !/SEU_PROJETO|SUA_CHAVE/i.test(cfg.url + cfg.publishableKey));
  }
  function setSyncStatus(message, kind) {
    var node = el("sp-sync-status");
    if (!node) return;
    node.textContent = message;
    node.className = "sp-sync" + (kind ? " " + kind : "");
  }
  function setMessage(message, kind) {
    var node = el("sp-modal-message");
    if (!node) return;
    node.textContent = message || "";
    node.className = "sp-message" + (kind ? " " + kind : "");
    node.hidden = !message;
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
    var button = document.createElement("button");
    button.type = "button";
    button.id = "sp-account-button";
    button.className = "sp-account-btn";
    button.textContent = "Entrar / Minha conta";
    button.addEventListener("click", openModal);
    var target = document.querySelector(".top-actions") || document.querySelector(".hero-pills") || document.querySelector(".hero .wrap") || document.querySelector(".hero-inner");
    if (target) target.appendChild(button);

    var dashboard = document.createElement("section");
    dashboard.id = "sp-dashboard";
    dashboard.className = "sp-dashboard";
    dashboard.innerHTML =
      '<div class="sp-dashboard-head"><div><div class="sp-kicker">Área do aluno</div><h2>Seu progresso pessoal</h2></div><span class="sp-sync warn" id="sp-sync-status">Progresso neste dispositivo</span></div>' +
      '<div class="sp-stat-grid">' +
        '<div class="sp-stat"><strong id="sp-done">0</strong><span>Atividades concluídas</span></div>' +
        '<div class="sp-stat"><strong id="sp-percent">0%</strong><span>Progresso do curso</span></div>' +
        '<div class="sp-stat"><strong id="sp-score">—</strong><span>Nota da avaliação final</span></div>' +
      '</div>' +
      '<div class="sp-progress-track"><div class="sp-progress-fill" id="sp-progress-fill"></div></div>' +
      '<p class="sp-dashboard-note" id="sp-dashboard-note">Entre na sua conta para sincronizar seu progresso entre dispositivos.</p>';
    var home = document.getElementById("view-home");
    if (home) {
      var anchor = home.querySelector(".stats");
      if (anchor) anchor.insertAdjacentElement("afterend", dashboard);
      else home.insertBefore(dashboard, home.firstChild);
    } else {
      var main = document.querySelector("main.wrap") || document.querySelector("main");
      var top = main && main.querySelector(".topgrid");
      if (top) top.insertAdjacentElement("afterend", dashboard);
      else if (main) main.insertBefore(dashboard, main.firstChild);
    }

    var overlay = document.createElement("div");
    overlay.id = "sp-overlay";
    overlay.className = "sp-overlay";
    overlay.innerHTML =
      '<section class="sp-modal" role="dialog" aria-modal="true" aria-labelledby="sp-modal-title">' +
        '<div class="sp-modal-head"><h2 id="sp-modal-title">Minha conta de aluno</h2><button type="button" class="sp-close" id="sp-close" aria-label="Fechar">×</button></div>' +
        '<div id="sp-config-message" class="sp-config" hidden></div>' +
        '<div id="sp-auth-panel">' +
          '<div class="sp-tabs"><button type="button" id="sp-tab-signin" class="active">Entrar</button><button type="button" id="sp-tab-signup">Criar conta</button></div>' +
          '<form class="sp-form" id="sp-auth-form">' +
            '<label id="sp-name-wrap" hidden>Nome completo<input id="sp-name" autocomplete="name" maxlength="100"></label>' +
            '<label>E-mail<input id="sp-email" type="email" autocomplete="email" required></label>' +
            '<label>Senha<input id="sp-password" type="password" autocomplete="current-password" minlength="8" required></label>' +
            '<button class="sp-primary" id="sp-auth-submit" type="submit">Entrar</button>' +
          '</form>' +
          '<button type="button" class="sp-link" id="sp-forgot">Esqueci minha senha</button>' +
        '</div>' +
        '<div id="sp-user-panel" hidden>' +
          '<div class="sp-user-box"><strong id="sp-user-email"></strong><p>Seu progresso fica vinculado a esta conta.</p></div>' +
          '<form class="sp-form" id="sp-profile-form"><label>Nome que aparecerá no certificado<input id="sp-profile-name" maxlength="100" required></label><button class="sp-secondary" type="submit">Salvar meu nome</button></form>' +
          '<div class="sp-certificate" id="sp-certificate-status">A emissão do certificado depende da conclusão integral e da aprovação na avaliação final.</div>' +
          '<div class="sp-modal-actions"><button class="sp-secondary" type="button" id="sp-signout">Sair da conta</button></div>' +
        '</div>' +
        '<div class="sp-message" id="sp-modal-message" hidden></div>' +
      '</section>';
    overlay.addEventListener("click", function (event) { if (event.target === overlay) closeModal(); });
    document.body.appendChild(overlay);
    el("sp-close").addEventListener("click", closeModal);
    el("sp-tab-signin").addEventListener("click", function () { authMode = "signin"; renderAuthMode(); });
    el("sp-tab-signup").addEventListener("click", function () { authMode = "signup"; renderAuthMode(); });
    el("sp-auth-form").addEventListener("submit", handleAuthSubmit);
    el("sp-forgot").addEventListener("click", handlePasswordReset);
    el("sp-profile-form").addEventListener("submit", saveProfile);
    el("sp-signout").addEventListener("click", signOut);
    document.addEventListener("keydown", function (event) { if (event.key === "Escape") closeModal(); });
  }
  function openModal() {
    el("sp-overlay").classList.add("open");
    setMessage("", "");
    renderModal();
  }
  function closeModal() { el("sp-overlay").classList.remove("open"); }
  function renderAuthMode() {
    el("sp-tab-signin").classList.toggle("active", authMode === "signin");
    el("sp-tab-signup").classList.toggle("active", authMode === "signup");
    el("sp-name-wrap").hidden = authMode !== "signup";
    el("sp-auth-submit").textContent = authMode === "signup" ? "Criar minha conta" : "Entrar";
    el("sp-forgot").hidden = authMode !== "signin";
    el("sp-password").autocomplete = authMode === "signup" ? "new-password" : "current-password";
  }
  function renderModal() {
    var configured = !!client;
    el("sp-config-message").hidden = configured;
    el("sp-auth-panel").hidden = !configured || !!currentUser;
    el("sp-user-panel").hidden = !configured || !currentUser;
    if (!configured) {
      el("sp-config-message").textContent = "O login seguro ainda precisa ser conectado a um projeto Supabase. Consulte o arquivo SUPABASE_SETUP.md deste repositório. Não compartilhe a chave service_role/secret.";
    }
    if (currentUser) {
      el("sp-user-email").textContent = currentUser.email || "Conta conectada";
      el("sp-profile-name").value = (currentUser.user_metadata && currentUser.user_metadata.full_name) || "";
      renderCertificateStatus();
    } else {
      renderAuthMode();
    }
  }
  function updateDashboard() {
    var info = progressInfo();
    if (el("sp-done")) el("sp-done").textContent = info.done + " / " + info.total;
    if (el("sp-percent")) el("sp-percent").textContent = info.percent + "%";
    if (el("sp-score")) el("sp-score").textContent = info.score ? info.score + "%" : "—";
    if (el("sp-progress-fill")) el("sp-progress-fill").style.width = info.percent + "%";
    if (el("sp-dashboard-note")) {
      el("sp-dashboard-note").textContent = currentUser
        ? "Conta conectada: " + (currentUser.email || "") + ". Seu progresso é sincronizado automaticamente."
        : "Sem login, o progresso fica salvo apenas neste navegador. Entre na sua conta para sincronizar entre dispositivos.";
    }
    var button = el("sp-account-button");
    if (button) button.textContent = currentUser ? "Minha conta" : "Entrar / Minha conta";
    if (!client) setSyncStatus("Login ainda não configurado", "warn");
    else if (currentUser) setSyncStatus("Conta conectada", "ok");
    else setSyncStatus("Progresso local", "warn");
  }
  function renderCertificateStatus() {
    var node = el("sp-certificate-status");
    if (!node) return;
    var info = progressInfo();
    var eligible = info.done >= info.total && info.score >= 70;
    if (currentCertificate) {
      node.innerHTML = '<strong>Certificado emitido</strong><br>Código: ' + escapeHtml(currentCertificate.certificate_code) + '<br>Nota: ' + Number(currentCertificate.final_score).toFixed(1) + '%<br><button type="button" class="sp-primary" id="sp-download-certificate">Baixar certificado em PDF</button>';
      el("sp-download-certificate").addEventListener("click", function () { downloadCertificate(currentCertificate); });
    } else if (eligible) {
      node.innerHTML = '<strong>Você cumpriu os requisitos!</strong><br>Concluiu todas as atividades e alcançou pelo menos 70% na avaliação final.<br><button type="button" class="sp-primary" id="sp-issue-certificate">Emitir meu certificado</button>';
      el("sp-issue-certificate").addEventListener("click", issueCertificate);
    } else {
      node.textContent = "Para liberar o certificado: conclua " + info.total + " de " + info.total + " atividades e obtenha pelo menos 70% na avaliação final. Seu progresso atual: " + info.done + "/" + info.total + " atividades; nota final: " + (info.score ? info.score + "%" : "ainda não realizada") + ".";
    }
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char];
    });
  }
  async function handleAuthSubmit(event) {
    event.preventDefault();
    if (!client) return;
    setMessage("", "");
    var email = el("sp-email").value.trim();
    var password = el("sp-password").value;
    var name = el("sp-name").value.trim();
    var button = el("sp-auth-submit");
    button.disabled = true;
    try {
      if (authMode === "signup") {
        if (name.length < 3) throw new Error("Informe seu nome completo.");
        var signUp = await client.auth.signUp({
          email: email,
          password: password,
          options: {
            data: { full_name: name },
            emailRedirectTo: window.location.href
          }
        });
        if (signUp.error) throw signUp.error;
        if (!signUp.data.session) {
          setMessage("Cadastro iniciado! Confira seu e-mail e confirme a conta antes de entrar.", "success");
        } else {
          currentUser = signUp.data.user;
          setMessage("Conta criada com sucesso.", "success");
          await syncProgress();
          renderModal();
        }
      } else {
        var signIn = await client.auth.signInWithPassword({ email: email, password: password });
        if (signIn.error) throw signIn.error;
        currentUser = signIn.data.user;
        setMessage("Login realizado. Sincronizando seu progresso...", "success");
        await syncProgress();
        renderModal();
      }
    } catch (error) {
      setMessage(error.message || "Não foi possível concluir a operação.", "error");
    } finally {
      button.disabled = false;
    }
  }
  async function handlePasswordReset() {
    if (!client) return;
    var email = el("sp-email").value.trim();
    if (!email) { setMessage("Digite seu e-mail para receber o link de recuperação.", "error"); return; }
    var result = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.href });
    setMessage(result.error ? result.error.message : "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.", result.error ? "error" : "success");
  }
  async function saveProfile(event) {
    event.preventDefault();
    if (!client || !currentUser) return;
    var name = el("sp-profile-name").value.trim();
    if (name.length < 3) { setMessage("Informe seu nome completo.", "error"); return; }
    var result = await client.auth.updateUser({ data: { full_name: name } });
    if (result.error) setMessage(result.error.message, "error");
    else {
      currentUser = result.data.user;
      setMessage("Nome atualizado.", "success");
      renderModal();
    }
  }
  async function signOut() {
    if (!client) return;
    var result = await client.auth.signOut();
    if (result.error) setMessage(result.error.message, "error");
    else {
      currentUser = null;
      currentCertificate = null;
      renderModal();
      updateDashboard();
      setMessage("Você saiu da sua conta.", "success");
    }
  }
  function mergeScoreMaps(localScores, remoteScores) {
    var merged = Object.assign({}, remoteScores || {});
    Object.keys(localScores || {}).forEach(function (key) {
      var local = localScores[key], remote = merged[key];
      var localDate = local && (local.completedAt || local.date) ? new Date(local.completedAt || local.date).getTime() : 0;
      var remoteDate = remote && (remote.completedAt || remote.date) ? new Date(remote.completedAt || remote.date).getTime() : 0;
      if (!remote || localDate >= remoteDate) merged[key] = local;
    });
    return merged;
  }
  async function syncProgress() {
    if (!client || !currentUser || !adapter || syncing) return;
    syncing = true;
    setSyncStatus("Sincronizando...", "");
    try {
      var result = await client.from("course_progress")
        .select("progress, updated_at")
        .eq("user_id", currentUser.id)
        .eq("course_id", course.id)
        .maybeSingle();
      if (result.error) throw result.error;
      var localState = adapter.getState();
      var lastUser = localStorage.getItem(lastUserKey);
      var merged;
      if (lastUser && lastUser !== currentUser.id) {
        merged = result.data ? result.data.progress : adapter.emptyState();
      } else {
        merged = result.data ? adapter.mergeStates(localState, result.data.progress) : localState;
      }
      applyingRemote = true;
      adapter.setState(merged);
      applyingRemote = false;
      localStorage.setItem(lastUserKey, currentUser.id);
      var savedState = adapter.getState();
      var saveResult = await client.from("course_progress").upsert({
        user_id: currentUser.id,
        course_id: course.id,
        progress: savedState,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id,course_id" });
      if (saveResult.error) throw saveResult.error;
      await loadCertificate();
      setSyncStatus("Sincronizado", "ok");
      setMessage("", "");
    } catch (error) {
      applyingRemote = false;
      setSyncStatus("Falha na sincronização", "err");
      setMessage("Não foi possível sincronizar: " + (error.message || "erro desconhecido"), "error");
    } finally {
      syncing = false;
      updateDashboard();
      if (currentUser) renderCertificateStatus();
    }
  }
  function queueSync() {
    if (!client || !currentUser || applyingRemote) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncProgress, 900);
  }
  async function loadCertificate() {
    if (!client || !currentUser) { currentCertificate = null; return; }
    var result = await client.from("course_certificates")
      .select("*")
      .eq("user_id", currentUser.id)
      .eq("course_id", course.id)
      .maybeSingle();
    if (result.error) throw result.error;
    currentCertificate = result.data || null;
  }
  async function issueCertificate() {
    if (!client || !currentUser) return;
    var name = el("sp-profile-name").value.trim() || (currentUser.user_metadata && currentUser.user_metadata.full_name) || "";
    if (name.length < 3) { setMessage("Informe seu nome completo na sua conta antes de emitir.", "error"); return; }
    try {
      await syncProgress();
      var result = await client.rpc("issue_course_certificate", {
        p_course_id: course.id,
        p_student_name: name
      });
      if (result.error) throw result.error;
      currentCertificate = Array.isArray(result.data) ? result.data[0] : result.data;
      renderCertificateStatus();
      setMessage("Certificado emitido com sucesso!", "success");
      if (currentCertificate) downloadCertificate(currentCertificate);
    } catch (error) {
      setMessage(error.message || "Não foi possível emitir o certificado.", "error");
    }
  }
  function downloadCertificate(certificate) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      setMessage("O gerador de PDF não carregou. Atualize a página e tente novamente.", "error");
      return;
    }
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    var name = certificate.student_name || "Estudante";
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
    doc.text("PLATAFORMA DE ESTUDOS", 148.5, 34, { align: "center" });
    doc.setFontSize(29);
    doc.text("CERTIFICADO DE CONCLUSAO", 148.5, 58, { align: "center" });
    doc.setFont("times", "normal");
    doc.setFontSize(15);
    doc.text("Certificamos que", 148.5, 78, { align: "center" });
    doc.setFont("times", "bold");
    doc.setFontSize(25);
    doc.text(name, 148.5, 96, { align: "center", maxWidth: 235 });
    doc.setFont("times", "normal");
    doc.setFontSize(15);
    doc.text("concluiu o curso", 148.5, 112, { align: "center" });
    doc.setFont("times", "bold");
    doc.setFontSize(20);
    doc.text(course.title || "Curso", 148.5, 128, { align: "center", maxWidth: 240 });
    doc.setFont("times", "normal");
    doc.setFontSize(12);
    doc.text("Aproveitamento na avaliacao final: " + Number(certificate.final_score).toFixed(1) + "%", 148.5, 143, { align: "center" });
    doc.text("Emitido em " + date, 148.5, 155, { align: "center" });
    doc.setFontSize(10);
    doc.text("Codigo de verificacao: " + certificate.certificate_code, 148.5, 174, { align: "center" });
    doc.setFontSize(8);
    doc.text("Certificado de conclusao emitido por plataforma independente; nao equivale a diploma oficial.", 148.5, 185, { align: "center" });
    var filename = (course.id || "curso") + "-certificado-" + certificate.certificate_code + ".pdf";
    doc.save(filename);
  }
  async function boot() {
    if (isConfigured() && window.supabase && window.supabase.createClient) {
      client = window.supabase.createClient(cfg.url, cfg.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      var sessionResult = await client.auth.getSession();
      if (sessionResult.error) setMessage(sessionResult.error.message, "error");
      currentUser = sessionResult.data.session ? sessionResult.data.session.user : null;
      client.auth.onAuthStateChange(function (_event, session) {
        currentUser = session ? session.user : null;
        if (!currentUser) currentCertificate = null;
        renderModal();
        updateDashboard();
        if (currentUser) setTimeout(syncProgress, 0);
      });
      if (currentUser) await syncProgress();
    }
    renderModal();
    updateDashboard();
  }

  mount();
  window.addEventListener("course:progress-changed", queueSync);
  if (adapter && adapter.onReady) adapter.onReady(updateDashboard);
  boot();
})();