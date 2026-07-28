import { db } from "./src/lib/firebase.js";
import { collection, getDocs } from "firebase/firestore";

async function testFirebase() {
    try {
        const snapshot = await getDocs(collection(db, "users"));
        console.log(
            "✅ Firebase connected successfully. Users:",
            snapshot.size
        );
    } catch (error) {
        console.error("❌ Firebase Error:", error);
    }
}

testFirebase();