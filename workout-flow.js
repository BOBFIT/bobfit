"use strict";

// Shared, data-only rules for guided sets, editing and Android notification imports.
const WorkoutFlow = (() => {
  const text = value => String(value || "").replace(/[\u2013\u2014]/g, "-").replace(/\u00d7/g, "x");
  const numeric = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  function validate(reps, weight) {
    if (String(reps).trim() === "" || !Number.isInteger(Number(reps)) || Number(reps) < 1 || Number(reps) > 1000) throw Error("Enter whole reps between 1 and 1,000.");
    if (String(weight).trim() === "" || !Number.isFinite(Number(weight)) || Number(weight) < 0 || Number(weight) > 2000) throw Error("Enter a weight between 0 and 2,000 kg. Use 0 for bodyweight.");
    return { reps: Number(reps), weightKg: Number(weight) };
  }
  function guide(log, target) {
    const own = text(`${target?.label || ""}. ${target?.details || ""}`);
    const notes = text(log?.notes);
    const cluster = own.match(/(\d+)\s*x\s*(\d+)\s*cluster/i);
    if (cluster) {
      const count = Math.min(12, Math.max(1, Number(cluster[1])));
      const rest = (own + "; " + notes).match(/(\d+)(?:\s*-\s*(\d+))?\s*sec(?:onds?)?\s*(?:rest|break)/i);
      const seconds = rest ? Math.min(60, Number(rest[2] || rest[1])) : 15;
      return { kind: "cluster", steps: Array.from({ length: count }, (_, i) => ({ label: `${cluster[2]} reps`, restSeconds: i < count - 1 ? seconds : 0 })) };
    }
    if (/rest[ -]pause/i.test(own)) {
      const sequence = (own + "; " + notes).match(/\b(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)(?:\s*\/\s*(\d+))?\b/);
      const explicitRests = [...notes.matchAll(/\brest\s*(\d+)(?:\s*-\s*(\d+))?\s*sec/gi)].map(m => Number(m[2] || m[1])).filter(n => n > 0 && n <= 60);
      const breakMatch = (own + "; " + notes).match(/(?:breaks?\s*:?\s*(\d+)\s*sec|(\d+)\s*sec\s*between)/i);
      const breakSeconds = breakMatch ? Number(breakMatch[1] || breakMatch[2]) : 20;
      const labels = sequence ? sequence.slice(1).filter(Boolean).map(n => `${n} reps`) : [target.label.replace(/^Set\s*\d+\s*:\s*/i, ""), ...Array(Math.max(2, explicitRests.length)).fill("To failure")];
      return { kind: "rest-pause", steps: labels.slice(0, 8).map((label, i) => ({ label, restSeconds: i < labels.length - 1 ? explicitRests[i] || breakSeconds : 0 })) };
    }
    const combined = text(log?.name).match(/^(.+?)\s+superset\s+(?:w\/|with)\s*(.+)$/i);
    if (combined) return { kind: "superset", steps: [
      { label: target?.label || "Working set", name: combined[1].trim(), restSeconds: 0 },
      { label: "To failure", name: combined[2].trim(), restSeconds: 0 },
    ] };
    return null;
  }
  function recalculate(set) {
    if (!set.sections?.length) return set;
    set.reps = numeric(set.sections[0].reps);
    set.weightKg = numeric(set.sections[0].weightKg);
    set.totalReps = set.sections.reduce((sum, section) => sum + numeric(section.reps), 0);
    set.complete = set.sections.length >= (set.guide?.steps?.length || 1);
    return set;
  }
  function record(log, target, input, id, createdAt) {
    const value = validate(input.reps, input.weightKg);
    let set = (log.sets || []).find(s => s.targetId === (target?.id || "") && s.complete === false);
    const plan = set?.guide || guide(log, target);
    if (!plan) {
      set = { id, ...value, targetId: target?.id || "", targetLabel: target?.label || "Working set", targetDetails: target?.details || "", createdAt };
      (log.sets ||= []).push(set);
      return { set, complete: true, restSeconds: null };
    }
    if (!set) {
      set = { id: `group-${id}`, targetId: target?.id || "", targetLabel: target?.label || "Working set", targetDetails: target?.details || "", createdAt, guide: plan, complete: false, sections: [] };
      (log.sets ||= []).push(set);
    }
    const step = plan.steps[set.sections.length];
    if (!step) throw Error("This set is already complete.");
    set.sections.push({ id, ...value, label: step.label, name: step.name || log.name, restSeconds: step.restSeconds, createdAt });
    recalculate(set);
    return { set, complete: set.complete, restSeconds: set.complete ? null : step.restSeconds };
  }
  function volume(set) {
    return (set.sections?.length ? set.sections : [set]).reduce((sum, s) => sum + numeric(s.weightKg) * numeric(s.reps), 0);
  }
  function removeEntry(log, id) {
    log.sets = (log.sets || []).filter(set => {
      if (set.id === id) return false;
      if (set.sections?.some(section => section.id === id)) {
        set.sections = set.sections.filter(section => section.id !== id);
        if (!set.sections.length) return false;
        recalculate(set);
      }
      return true;
    });
  }
  function containsEntry(log, id) {
    return (log.sets || []).some(set => set.id === id || set.sections?.some(part => part.id === id));
  }
  function importEntry(log, entry) {
    if (containsEntry(log, entry.id)) return;
    const value = validate(entry.reps, entry.weightKg);
    const base = { id: entry.id, ...value, createdAt: entry.createdAt };
    if (!entry.groupId || !entry.guide?.steps?.length) {
      (log.sets ||= []).push({ ...base, targetId: entry.targetId || "", targetLabel: entry.targetLabel || "Working set", targetDetails: entry.targetDetails || "" });
      return;
    }
    let set = (log.sets || []).find(item => item.id === entry.groupId);
    if (!set) {
      set = { id: entry.groupId, targetId: entry.targetId, targetLabel: entry.targetLabel, targetDetails: entry.targetDetails || "", createdAt: entry.createdAt, guide: entry.guide, sections: [], complete: false };
      (log.sets ||= []).push(set);
    }
    set.sections.push({ ...base, sectionIndex: entry.sectionIndex, label: entry.sectionLabel, name: entry.sectionName || log.name });
    set.sections.sort((a, b) => (a.sectionIndex ?? 0) - (b.sectionIndex ?? 0));
    recalculate(set);
  }
  return { validate, guide, recalculate, record, volume, removeEntry, containsEntry, importEntry };
})();
if (typeof module !== "undefined") module.exports = WorkoutFlow;
