import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

class StayZenRepository {
  StayZenRepository({
    FirebaseFirestore? firestore,
    FirebaseAuth? auth,
  })  : _db = firestore ?? FirebaseFirestore.instance,
        _auth = auth ?? FirebaseAuth.instance;

  final FirebaseFirestore _db;
  final FirebaseAuth _auth;

  Stream<List<Map<String, dynamic>>> watchPosts({int limit = 30}) {
    return _db
        .collection('posts')
        .orderBy('createdAt', descending: true)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Future<Map<String, dynamic>?> getPost(String id) async {
    final snap = await _db.collection('posts').doc(id).get();
    if (!snap.exists) return null;
    return {'id': snap.id, ...snap.data()!};
  }

  Stream<List<Map<String, dynamic>>> watchUserBookings({int limit = 50}) {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return const Stream.empty();
    return _db
        .collection('bookings')
        .where('userId', isEqualTo: uid)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Stream<List<Map<String, dynamic>>> watchUserPayments({int limit = 50}) {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return const Stream.empty();
    return _db
        .collection('payments')
        .where('userId', isEqualTo: uid)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Stream<List<Map<String, dynamic>>> watchUserFavorites() {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return const Stream.empty();
    return _db
        .collection('favorites')
        .where('userId', isEqualTo: uid)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Future<void> toggleFavorite({
    required String postId,
    required Map<String, dynamic> postData,
  }) async {
    final uid = _auth.currentUser?.uid;
    if (uid == null) throw StateError('Not signed in');

    final q = await _db
        .collection('favorites')
        .where('userId', isEqualTo: uid)
        .where('propertyId', isEqualTo: postId)
        .limit(1)
        .get();

    if (q.docs.isNotEmpty) {
      await q.docs.first.reference.delete();
      return;
    }

    await _db.collection('favorites').add({
      'userId': uid,
      'propertyId': postId,
      'propertyData': postData,
      'createdAt': DateTime.now().toIso8601String(),
    });
  }

  Stream<List<Map<String, dynamic>>> watchBlogs({int limit = 50}) {
    return _db
        .collection('blogs')
        .orderBy('createdAt', descending: true)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Future<Map<String, dynamic>?> getBlog(String id) async {
    final snap = await _db.collection('blogs').doc(id).get();
    if (!snap.exists) return null;
    return {'id': snap.id, ...snap.data()!};
  }

  Stream<List<Map<String, dynamic>>> watchUserNotifications({int limit = 50}) {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return const Stream.empty();
    return _db
        .collection('notifications')
        .where('targetId', isEqualTo: uid)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Stream<List<Map<String, dynamic>>> watchUserChats({int limit = 20}) {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return const Stream.empty();
    return _db
        .collection('chats')
        .where('participants', arrayContains: uid)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Stream<List<Map<String, dynamic>>> watchRoommateRequests() {
    return _db
        .collection('roommate_requests')
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Stream<List<Map<String, dynamic>>> watchPendingChatRequests() {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return const Stream.empty();
    return _db
        .collection('chat_requests')
        .where('targetUserId', isEqualTo: uid)
        .where('status', isEqualTo: 'pending')
        .snapshots()
        .map((s) => s.docs.map((d) => {'id': d.id, ...d.data()}).toList());
  }

  Future<void> createRoommateRequest(Map<String, dynamic> data) async {
    final uid = _auth.currentUser?.uid;
    if (uid == null) throw StateError('Not signed in');
    final requestId = (await _db.collection('roommate_requests').add({
      ...data,
      'userId': uid,
      'createdAt': DateTime.now().toIso8601String(),
    })).id;

    // Sync with posts collection for global discovery
    await _db.collection('posts').doc(requestId).set({
      ...data,
      'userId': uid,
      'originalId': requestId,
      'postType': 'roommate',
      'createdAt': DateTime.now().toIso8601String(),
    });
  }

  Future<void> requestChat(Map<String, dynamic> req) async {
    final uid = _auth.currentUser?.uid;
    if (uid == null) throw StateError('Not signed in');

    await _db.collection('chat_requests').add({
      'requestId': req['id'],
      'senderId': uid,
      'senderName': _auth.currentUser?.displayName ?? _auth.currentUser?.email?.split('@')[0] ?? 'User',
      'targetUserId': req['userId'],
      'propertyName': req['propertyName'],
      'status': 'pending',
      'createdAt': DateTime.now().toIso8601String(),
    });

    await _db.collection('notifications').add({
      'targetId': req['userId'],
      'title': 'New Roommate Request',
      'message': '${_auth.currentUser?.displayName ?? 'Someone'} wants to chat about ${req['propertyName']}',
      'type': 'roommate_request',
      'read': false,
      'createdAt': DateTime.now().toIso8601String(),
    });
  }

  Future<void> acceptChatRequest(String requestId, Map<String, dynamic> data) async {
    await _db.collection('chat_requests').doc(requestId).update({'status': 'accepted'});
    
    final participants = [data['senderId'], data['targetUserId']];
    participants.sort();
    final chatId = participants.join('_');

    await _db.collection('chats').doc(chatId).set({
      'participants': participants,
      'lastMessage': 'Chat started',
      'updatedAt': DateTime.now().toIso8601String(),
    }, SetOptions(merge: true));

    await _db.collection('notifications').add({
      'targetId': data['senderId'],
      'title': 'Request Accepted',
      'message': 'Your chat request was accepted!',
      'type': 'request_accepted',
      'read': false,
      'createdAt': DateTime.now().toIso8601String(),
    });
  }

  Stream<List<Map<String, dynamic>>> watchMessages(String chatId) {
    return _db
        .collection('chats')
        .doc(chatId)
        .collection('messages')
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((s) => s.docs.map((d) => d.data()).toList());
  }

  Future<void> sendMessage(String chatId, String text) async {
    final uid = _auth.currentUser?.uid;
    if (uid == null) return;

    await _db.collection('chats').doc(chatId).collection('messages').add({
      'text': text,
      'senderId': uid,
      'createdAt': DateTime.now().toIso8601String(),
    });

    await _db.collection('chats').doc(chatId).update({
      'lastMessage': text,
      'updatedAt': DateTime.now().toIso8601String(),
    });
  }
}

