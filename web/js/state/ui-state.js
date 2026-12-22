/* Flüchtiger Zustand der Oberfläche, den sich mehrere Ansichten teilen. Wird nicht gespeichert. */

export const ui = {
  mode: 'rec', // Körpergrafik: 'rec' = Erholung, 'week' = 7-Tage-Bilanz
  hourOffset: 0, // "Blick voraus" in Stunden
  selectedMuscle: null,
  draftItems: [], // erkannte, noch nicht gespeicherte Übungen
  previewMuscles: new Set(), // Muskeln der Vorschau, in der Körpergrafik umrandet
  forcedGroup: null, // vom Nutzer gewählte Gruppe im Vorschlag, z. B. 'push' oder 'sp:lauf'
  goalForm: null, // offenes Formular in "Deine Ziele"
};
