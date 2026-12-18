// Configuração do app — único arquivo que muda entre ambientes.
// firebaseConfig: cole aqui o bloco que o Firebase mostra (é público, não é senha).
// Enquanto estiver null, o app roda em "modo local" (dados só neste aparelho).
export const firebaseConfig = {
  apiKey: "AIzaSyAqaRFziczVNSNmdvm8LWohGiD2WgqYA_0",
  authDomain: "europa-2027-e26d4.firebaseapp.com",
  projectId: "europa-2027-e26d4",
  storageBucket: "europa-2027-e26d4.firebasestorage.app",
  messagingSenderId: "463121074755",
  appId: "1:463121074755:web:3bab3a00dba836512c62f6"
};

// Só estes e-mails entram no app (as regras do Firestore repetem esta lista).
export const ALLOWED = [
  'thiagobrites19@gmail.com',
];
