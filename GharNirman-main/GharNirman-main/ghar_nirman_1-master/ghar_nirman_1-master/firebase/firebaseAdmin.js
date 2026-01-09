import admin from "firebase-admin";
import fs from "fs";
import path from "path";

const serviceAccount = require("./gharnirman-3a8a4-firebase-adminsdk-fbsvc-7b9f02430d.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

export default admin;
