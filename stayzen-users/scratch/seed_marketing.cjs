
const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc, increment, collection } = require('firebase/firestore');

const firebaseConfig = {
    apiKey: "AIzaSyA2-Pnc7p8NvjEhIB0ZVh64DifRDeS0FSE",
    authDomain: "stayzen-dcc00.firebaseapp.com",
    projectId: "stayzen-dcc00",
    storageBucket: "stayzen-dcc00.firebasestorage.app",
    messagingSenderId: "538053550578",
    appId: "1:538053550578:web:b093963a84778e46804b6b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function seed() {
    console.log("Seeding marketing stats...");
    try {
        const today = new Date().toISOString().split('T')[0];
        const shardId = "0";
        
        // Seed Daily Shard
        const shardRef = doc(db, "analytics", "visits", "daily", today, "shards", shardId);
        await setDoc(shardRef, { 
            metaTraffic: increment(92), 
            googleTraffic: increment(45),
            users: increment(137)
        }, { merge: true });

        // Seed Global Stats
        const globalRef = doc(db, "analytics", "marketing_stats");
        await setDoc(globalRef, { 
            totalMetaViews: increment(1243),
            totalMetaLeads: increment(54),
            lastUpdated: new Date().toISOString()
        }, { merge: true });

        console.log("✅ Successfully seeded marketing stats!");
        process.exit(0);
    } catch (err) {
        console.error("❌ Seeding failed:", err);
        process.exit(1);
    }
}

seed();
