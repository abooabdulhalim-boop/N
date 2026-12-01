const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getDatabase } = require("firebase-admin/database");

initializeApp({
  databaseURL: "https://school-management-system-bcc11-default-rtdb.firebaseio.com"
});

exports.createMilkUser = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "લૉગિન જરૂરી છે.");
  const callerUid = request.auth.uid;
  const roleSnap = await getDatabase().ref(`milkManagement/roles/${callerUid}`).get();
  if (roleSnap.val() !== "admin") {
    throw new HttpsError("permission-denied", "ફક્ત એડમિન જ નવા એકાઉન્ટ બનાવી શકે છે.");
  }

  const name = String(request.data?.name || "").trim();
  const email = String(request.data?.email || "").trim().toLowerCase();
  const password = String(request.data?.password || "");
  if (!name || !email || password.length < 6) {
    throw new HttpsError("invalid-argument", "નામ, યોગ્ય ઈમેલ અને ઓછામાં ઓછા 6 અક્ષરનો પાસવર્ડ જરૂરી છે.");
  }

  let user;
  try {
    user = await getAuth().createUser({ email, password, displayName: name, disabled: false });
    await getDatabase().ref(`milkManagement/profiles/${user.uid}`).set({
      name,
      email,
      approved: true,
      createdAt: new Date().toISOString(),
      createdBy: callerUid
    });
    await getDatabase().ref(`milkManagement/roles/${user.uid}`).set("user");
    return { uid: user.uid, email: user.email };
  } catch (error) {
    if (user?.uid) await getAuth().deleteUser(user.uid).catch(() => {});
    if (error.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "આ ઈમેલથી એકાઉન્ટ પહેલેથી موجود છે.");
    }
    throw new HttpsError("internal", error.message || "એકાઉન્ટ બનાવવામાં સમસ્યા આવી.");
  }
});
