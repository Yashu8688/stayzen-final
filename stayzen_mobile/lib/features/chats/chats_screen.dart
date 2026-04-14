import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../services/stayzen_repository.dart';

class ChatsScreen extends StatelessWidget {
  const ChatsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();
    final user = FirebaseAuth.instance.currentUser;
    final cs = Theme.of(context).colorScheme;

    return StreamBuilder<List<Map<String, dynamic>>>(
      stream: repo.watchUserChats(),
      builder: (context, snap) {
        if (snap.hasError) return const Center(child: Text('Failed to load conversations.'));
        if (!snap.hasData) return const Center(child: CircularProgressIndicator());

        final chats = snap.data!;
        if (chats.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.forum_outlined, size: 48, color: cs.primary.withOpacity(0.2)),
                const SizedBox(height: 16),
                const Text('No connections yet.', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                const Text('Book stays or find roommates to chat.', style: TextStyle(color: Colors.grey)),
              ],
            ),
          );
        }

        return ListView.separated(
          padding: const EdgeInsets.all(16),
          itemCount: chats.length,
          separatorBuilder: (_, __) => const SizedBox(height: 12),
          itemBuilder: (context, i) {
            final c = chats[i];
            final lastMsg = (c['lastMessage'] ?? 'Tap to chat').toString();
            final lastAt = (c['updatedAt'] ?? '').toString();
            final participants = List<String>.from(c['participants'] ?? []);
            final otherId = participants.firstWhere((p) => p != user?.uid, orElse: () => 'Resident');

            return Card(
              margin: EdgeInsets.zero,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: cs.primaryContainer,
                  child: Text(otherId[0].toUpperCase(), style: TextStyle(color: cs.primary, fontWeight: FontWeight.w900)),
                ),
                title: Text(otherId, style: const TextStyle(fontWeight: FontWeight.w800)),
                subtitle: Text(lastMsg, maxLines: 1, overflow: TextOverflow.ellipsis),
                trailing: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    if (lastAt.isNotEmpty)
                      Text(
                        lastAt.split('T')[0],
                        style: const TextStyle(fontSize: 10, color: Colors.grey),
                      ),
                    const Icon(Icons.chevron_right, size: 18),
                  ],
                ),
                onTap: () => context.push('/chat/${c['id']}'),
              ),
            );
          },
        );
      },
    );
  }
}
