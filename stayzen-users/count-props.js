
import { db } from './firebase.js';
import { collection, getDocs } from 'firebase/firestore';

async function count() {
    const q = collection(db, "properties");
    const snap = await getDocs(q);
    console.log("Total properties in DB:", snap.size);
    snap.docs.forEach(d => console.log(d.id, d.data().propertyName || d.data().name, "isLive:", d.data().isLive, "postType:", d.data().postType));
}

count();
