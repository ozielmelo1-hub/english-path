(function () {
  "use strict";
  var QUIZ_KEY = "english_assessment_scores_v1";
  function readScores() {
    try { return JSON.parse(localStorage.getItem(QUIZ_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function mergeScores(localScores, remoteScores) {
    var merged = Object.assign({}, remoteScores || {});
    Object.keys(localScores || {}).forEach(function (key) {
      var a = localScores[key], b = merged[key];
      var at = a && a.completedAt ? new Date(a.completedAt).getTime() : 0;
      var bt = b && b.completedAt ? new Date(b.completedAt).getTime() : 0;
      if (!b || at >= bt) merged[key] = a;
    });
    return merged;
  }
  window.COURSE_CONFIG = { id: "english-path", title: "Inglês do zero à conversação", totalItems: 182 };
  window.courseAdapter = {
    emptyState: function () { return { completed: [], quizScores: {}, certificateScore: 0 }; },
    getState: function () {
      var quizScores = readScores();
      return { completed: Array.from(completed), quizScores: quizScores, certificateScore: Number(quizScores.final && quizScores.final.percentage || 0) };
    },
    mergeStates: function (local, remote) {
      var quizScores = mergeScores(local.quizScores, remote.quizScores);
      var completed = Array.from(new Set((local.completed || []).concat(remote.completed || []).map(String)));
      return { completed: completed, quizScores: quizScores, certificateScore: Number(quizScores.final && quizScores.final.percentage || local.certificateScore || remote.certificateScore || 0) };
    },
    setState: function (next) {
      completed = new Set((next.completed || []).map(String));
      localStorage.setItem(KEY, JSON.stringify(Array.from(completed)));
      if (window.EnglishAssessments) window.EnglishAssessments.setScores(next.quizScores || {});
      render();
    },
    getCompletedCount: function () { return completed.size; },
    getCertificateScore: function () {
      var result = readScores().final;
      return Number(result && result.percentage || 0);
    }
  };
})();