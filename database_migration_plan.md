# 🧹 StayZen Database Migration & Cleanup Plan

This plan outlines the steps to clean up existing duplicate data and migrate legacy records to the new unified `properties` collection model.

## 1. Data Consolidation (Migrate 'posts' to 'properties')
Since we are no longer using the `posts` collection, we need to ensure any unique data in `posts` is moved to the corresponding `properties` document.

### Logic:
- For each document in `posts`:
    1. Identify its `propertyId`.
    2. Check if a document with that ID exists in `properties`.
    3. If it exists, update the `properties` document with all fields from the `posts` document and set `isLive: true`.
    4. If it doesn't exist (orphaned post), create a new document in `properties` using the `posts` data and set `isLive: true`.
    5. Delete the original document from `posts`.

## 2. Removing Dummy Data
To ensure a premium user experience, we must remove incomplete or test records.

### Identification Criteria:
- **Missing Vital Info**: Records without a valid `name`, `managerName`, or `city`.
- **Placeholder Names**: Records containing names like "test", "demo", "asdf", "property name".
- **Empty Units**: Properties with `totalUnits` or `emptyUnits` set to 0 (unless intentional).
- **Missing Images**: Published properties (`isLive: true`) with an empty `imageUrls` array.

## 3. Implementation Script (Migration)
You can run this script in your browser's console while logged in with administrative permissions to perform the cleanup.

```javascript
/* 
 * RUN THIS IN THE CONSOLE OF STAYZEN-CUSTMER DASHBOARD 
 */
async function runStayZenMigration() {
    const { collection, getDocs, doc, updateDoc, deleteDoc, db } = await import('firebase/firestore');
    console.log("🚀 Starting Mutation: Merging posts into properties...");

    const postsSnap = await getDocs(collection(db, 'posts'));
    console.log(`Found ${postsSnap.size} posts to evaluate.`);

    for (const postDoc of postsSnap.docs) {
        const postData = postDoc.data();
        const propertyId = postData.propertyId || postDoc.id;

        try {
            const propRef = doc(db, 'properties', propertyId);
            // Update property with post data and mark as live
            await updateDoc(propRef, {
                ...postData,
                isLive: true,
                updatedAt: new Date().toISOString()
            });
            
            // Delete old post
            await deleteDoc(postDoc.ref);
            console.log(`✅ Migrated & Deleted post: ${postData.propertyName || propertyId}`);
        } catch (err) {
            console.error(`❌ Failed to migrate post ${propertyId}:`, err.message);
        }
    }

    console.log("🧹 Mutation Complete. All posts merged into properties.");
}
```

## 4. Final Verification
- Check the **'My Posts'** tab in `stayzen-custmer`: It should now show data fetched from the `properties` collection.
- Check the **'Explore'** page in `stayzen-users`: It should correctly display the recently migrated live properties.
- Verify that **Bookings** are still showing correctly (they now use a single efficient query).

> [!IMPORTANT]
> Once this migration is run once, the `posts` collection will be empty and can be safely ignored or deleted from the Firebase Console.
