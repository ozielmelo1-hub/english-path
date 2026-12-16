(function () {
  "use strict";
  var STORAGE_KEY = "english_assessment_scores_v1";
  var scores = {};
  try { scores = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {}; } catch (e) {}

  var months = [
    {id:1,title:"Mês 1 — Fundamentos",questions:[
      {q:"Complete: I ___ Brazilian.",o:["am","is","are","be"],a:0,why:"Com o pronome I, usamos am: I am Brazilian."},
      {q:"Complete: She ___ my sister.",o:["am","is","are","be"],a:1,why:"Com he, she e it, usamos is."},
      {q:"Escolha a pergunta correta.",o:["Are you a student?","Is you a student?","Am you a student?","Do you are a student?"],a:0,why:"O verbo to be vem antes do sujeito em perguntas: Are you...?"},
      {q:"Complete: I have ___ orange.",o:["a","an","the a","some"],a:1,why:"Usamos an antes de som vocálico: an orange."},
      {q:"Qual demonstrativo indica plural e proximidade?",o:["This","That","These","It"],a:2,why:"These significa “estes/estas” e indica plural próximo."}
    ]},
    {id:2,title:"Mês 2 — Rotina e presente simples",questions:[
      {q:"Complete: He ___ to work every day.",o:["go","goes","going","is go"],a:1,why:"Na terceira pessoa do singular do Simple Present, acrescentamos -s ou -es: goes."},
      {q:"Complete a pergunta: ___ she study English?",o:["Do","Does","Is","Are"],a:1,why:"Com she, he ou it, usamos Does + verbo na forma base."},
      {q:"Complete: They ___ work on Sundays.",o:["doesn't","don't","isn't","aren't"],a:1,why:"Com they, a negativa do Simple Present usa don't."},
      {q:"Complete: She usually ___ breakfast at 7.",o:["have","has","haves","having"],a:1,why:"Na terceira pessoa do singular, have passa a has."},
      {q:"A pergunta “How often...?” solicita informação sobre:",o:["Lugar","Frequência","Identidade","Preço"],a:1,why:"How often significa “com que frequência?”."}
    ]},
    {id:3,title:"Mês 3 — Passado e futuro",questions:[
      {q:"Complete: Yesterday, I ___ at home.",o:["am","is","was","were"],a:2,why:"Was é a forma passada de to be usada com I, he, she e it."},
      {q:"Complete: They ___ a movie last night.",o:["watch","watched","watches","watching"],a:1,why:"Para verbos regulares no Simple Past, normalmente acrescentamos -ed."},
      {q:"Complete: Did you ___ your homework?",o:["did","do","does","doing"],a:1,why:"Depois de did, usamos o verbo na forma base: Did you do...?"},
      {q:"Qual é o passado de “go”?",o:["goed","gone","went","going"],a:2,why:"Go é irregular: go — went — gone."},
      {q:"Complete: I am going to ___ tomorrow.",o:["travel","travels","travelled","travelling"],a:0,why:"Depois de going to, usamos o verbo na forma base."}
    ]},
    {id:4,title:"Mês 4 — Situações reais",questions:[
      {q:"Complete: She ___ dinner now.",o:["cook","cooks","is cooking","cooked"],a:2,why:"Uma ação acontecendo agora usa Present Continuous: am/is/are + verbo-ing."},
      {q:"Complete: There is ___ water in the bottle.",o:["some","many","a few","an"],a:0,why:"Some é usado em frases afirmativas com substantivos incontáveis, como water."},
      {q:"Complete: How ___ apples do you need?",o:["much","many","any","some"],a:1,why:"Apples é contável e está no plural; usamos how many."},
      {q:"A frase “Could you help me, please?” é usada para:",o:["Fazer um pedido educado","Falar do passado","Dar uma ordem","Descrever rotina"],a:0,why:"Could you...? é uma forma educada de pedir ajuda."},
      {q:"Complete: You ___ practice every day to improve.",o:["should","shouldn't","can't","mustn't"],a:0,why:"Should expressa conselho ou recomendação."}
    ]},
    {id:5,title:"Mês 5 — Experiências e opiniões",questions:[
      {q:"Complete: Have you ever ___ to London?",o:["go","went","been","going"],a:2,why:"A expressão Have you ever been to...? pergunta sobre experiências de vida."},
      {q:"Complete: I have just ___ my homework.",o:["finish","finished","finishing","finishes"],a:1,why:"O Present Perfect usa have/has + particípio passado: have finished."},
      {q:"Complete: I have lived here ___ 2020.",o:["for","since","during","at"],a:1,why:"Since indica o ponto de início: since 2020."},
      {q:"Complete: We have known each other ___ two years.",o:["since","for","at","on"],a:1,why:"For indica duração: for two years."},
      {q:"Qual palavra introduz uma razão?",o:["But","Because","Then","Finally"],a:1,why:"Because significa “porque” e apresenta a razão ou causa."}
    ]},
    {id:6,title:"Mês 6 — Conversação e consolidação",questions:[
      {q:"Qual expressão é adequada para pedir que alguém repita?",o:["Could you repeat that, please?","What time is it?","I am fine.","See you yesterday."],a:0,why:"Could you repeat that, please? é uma forma educada de pedir repetição."},
      {q:"First, then, finally são expressões usadas para:",o:["Indicar sequência","Indicar posse","Negar uma frase","Perguntar preço"],a:0,why:"Essas expressões organizam acontecimentos em sequência."},
      {q:"A expressão “I think...” é usada para:",o:["Expressar opinião","Indicar idade","Pedir licença","Falar de obrigação"],a:0,why:"I think significa “eu penso/acho” e introduz uma opinião."},
      {q:"Em uma conversa, “What about you?” serve para:",o:["Encerrar a conversa","Devolver a pergunta ao interlocutor","Pedir uma tradução","Falar do passado"],a:1,why:"What about you? significa “e você?” e convida a outra pessoa a responder."},
      {q:"Qual frase está no Present Perfect?",o:["I visit London every year.","I visited London yesterday.","I have visited London.","I am visiting London now."],a:2,why:"Present Perfect: have/has + particípio passado; aqui, have visited."}
    ]}
  ];

  var active = null;
  function saveScores() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    window.dispatchEvent(new CustomEvent("course:progress-changed"));
  }
  function render() {
    var root = document.getElementById("englishAssessments");
    if (!root) return;
    var cards = months.map(function (month) {
      var result = scores["month" + month.id];
      return '<article class="sp-quiz-card"><strong>' + month.title + '</strong><small>5 questões · ' + (result ? "Última nota: " + result.score + "/" + result.total + " (" + result.percentage + "%)" : "Ainda não realizado") + '</small><button type="button" data-quiz="' + month.id + '">Fazer teste</button></article>';
    }).join("");
    var final = scores.final;
    root.innerHTML =
      '<h2>Exercícios e avaliações</h2>' +
      '<p class="sp-assessments-intro">Faça os testes mensais para revisar o conteúdo. A avaliação final tem 20 questões e exige pelo menos 70% para liberar o certificado, além da conclusão das 182 atividades.</p>' +
      '<div class="sp-quiz-grid">' + cards +
      '<article class="sp-quiz-card"><strong>Avaliação final</strong><small>20 questões · ' + (final ? "Última nota: " + final.score + "/" + final.total + " (" + final.percentage + "%)" : "Necessária para o certificado") + '</small><button type="button" data-quiz="final">Iniciar avaliação final</button></article>' +
      '</div><div class="sp-quiz-runner" id="englishQuizRunner"></div>';
    root.querySelectorAll("[data-quiz]").forEach(function (button) {
      button.addEventListener("click", function () { startQuiz(button.getAttribute("data-quiz")); });
    });
  }
  function shuffle(items) {
    var copy = items.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = copy[i]; copy[i] = copy[j]; copy[j] = temp;
    }
    return copy;
  }
  function startQuiz(id) {
    var questions = id === "final" ? shuffle(months.reduce(function (all, month) { return all.concat(month.questions); }, [])).slice(0, 20) : months.find(function (m) { return m.id === Number(id); }).questions;
    active = { id: id, questions: questions, answers: {} };
    renderQuiz();
    var runner = document.getElementById("englishQuizRunner");
    if (runner) runner.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function renderQuiz() {
    var runner = document.getElementById("englishQuizRunner");
    if (!runner || !active) return;
    var title = active.id === "final" ? "Avaliação final — 20 questões" : months[Number(active.id) - 1].title;
    var questions = active.questions.map(function (q, i) {
      var options = q.o.map(function (option, j) {
        return '<label class="sp-option"><input type="radio" name="english-q-' + i + '" value="' + j + '"><span>' + option + '</span></label>';
      }).join("");
      return '<div class="sp-question"><strong>' + (i + 1) + '. ' + q.q + '</strong>' + options + '</div>';
    }).join("");
    runner.innerHTML = '<div class="sp-dashboard-head"><h2>' + title + '</h2><button type="button" class="sp-secondary" id="englishQuizClose">Fechar</button></div>' +
      '<div class="sp-card">' + questions + '<button type="button" class="sp-quiz-submit" id="englishQuizFinish">Corrigir avaliação</button><div id="englishQuizFeedback"></div></div>';
    runner.querySelectorAll('input[type="radio"]').forEach(function (input) {
      input.addEventListener("change", function () {
        var parts = input.name.split("-");
        active.answers[Number(parts[2])] = Number(input.value);
      });
    });
    document.getElementById("englishQuizClose").addEventListener("click", function () { active = null; runner.innerHTML = ""; });
    document.getElementById("englishQuizFinish").addEventListener("click", finishQuiz);
  }
  function finishQuiz() {
    if (!active) return;
    if (Object.keys(active.answers).length !== active.questions.length) {
      document.getElementById("englishQuizFeedback").innerHTML = '<div class="sp-feedback bad">Responda todas as questões antes de finalizar.</div>';
      return;
    }
    var score = active.questions.reduce(function (sum, q, i) { return sum + (active.answers[i] === q.a ? 1 : 0); }, 0);
    var percentage = Math.round(score / active.questions.length * 100);
    var result = { score: score, total: active.questions.length, percentage: percentage, completedAt: new Date().toISOString() };
    scores[active.id === "final" ? "final" : "month" + active.id] = result;
    saveScores();
    var explanations = active.questions.map(function (q, i) {
      var correct = active.answers[i] === q.a;
      return '<div class="sp-feedback ' + (correct ? "good" : "bad") + '"><strong>' + (i + 1) + '. ' + (correct ? "Correto." : "Resposta correta: " + q.o[q.a] + ".") + '</strong> ' + q.why + '</div>';
    }).join("");
    var feedbackHtml =
      '<div class="sp-feedback ' + (percentage >= 70 ? "good" : "bad") + '"><strong>Resultado: ' + score + '/' + active.questions.length + ' (' + percentage + '%).</strong> ' +
      (percentage >= 70 ? "Muito bem! Continue praticando." : "Revise as explicações e tente novamente.") + '</div>' + explanations;
    var quizTitle = active.id === "final" ? "Avaliação final — resultado" : months[Number(active.id) - 1].title + " — resultado";
    render();
    var runner = document.getElementById("englishQuizRunner");
    runner.innerHTML = '<div class="sp-dashboard-head"><h2>' + quizTitle + '</h2></div>' + feedbackHtml +
      '<button type="button" class="sp-secondary" id="englishQuizCloseResult">Fechar resultado</button>';
    document.getElementById("englishQuizCloseResult").addEventListener("click", function () { runner.innerHTML = ""; });
    active = null;
  }
  window.EnglishAssessments = {
    getScores: function () { return JSON.parse(JSON.stringify(scores)); },
    setScores: function (next) { scores = next || {}; localStorage.setItem(STORAGE_KEY, JSON.stringify(scores)); render(); },
    reset: function () { scores = {}; localStorage.removeItem(STORAGE_KEY); render(); saveScores(); }
  };
  var anchor = document.querySelector(".topgrid");
  if (anchor) {
    var section = document.createElement("section");
    section.id = "englishAssessments";
    section.className = "sp-assessments";
    anchor.insertAdjacentElement("afterend", section);
  }
  render();
})();