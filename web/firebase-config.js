/* Tagesform: Zugangsdaten. Diese Werte sind nicht geheim, sie stehen in jeder Firebase-Web-App im Browser.
   Den Block "firebase" aus der Firebase-Konsole kopieren (Projekteinstellungen > Deine Apps > SDK-Konfiguration > Konfiguration).
   coachUrl = Adresse des Cloudflare Workers (z. B. https://tagesform-coach.DEINNAME.workers.dev). Leer lassen = KI-Coach aus. */
window.TF_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCDo0G2Q6pXv8dnnvrMnJlM7rbj2UVHcyQ",
    authDomain: "ohneplan-58866.firebaseapp.com",
    projectId: "ohneplan-58866",
    storageBucket: "ohneplan-58866.firebasestorage.app",
    messagingSenderId: "1068799263961",
    appId: "1:1068799263961:web:1489342ec6a031e418eac8"
  },
  coachUrl: "https://tagesform-coach.ralfg-walk.workers.dev"
};
