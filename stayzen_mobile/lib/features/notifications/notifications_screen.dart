import 'package:flutter/material.dart';

import '../../services/stayzen_repository.dart';

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();

    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: StreamBuilder<List<Map<String, dynamic>>>(
        stream: repo.watchUserNotifications(),
        builder: (context, snap) {
          if (snap.hasError) return const Center(child: Text('Failed to load notifications.'));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());

          final items = snap.data!;
          if (items.isEmpty) return const Center(child: Text('No notifications.'));

          items.sort((a, b) => (b['createdAt'] ?? '').toString().compareTo((a['createdAt'] ?? '').toString()));

          return ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            itemCount: items.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (context, i) {
              final n = items[i];
              final title = (n['title'] ?? 'Update').toString();
              final message = (n['message'] ?? '').toString();
              final type = (n['type'] ?? '').toString();

              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: const TextStyle(fontWeight: FontWeight.w900)),
                      const SizedBox(height: 6),
                      if (type.trim().isNotEmpty)
                        Text(type, style: TextStyle(color: Theme.of(context).colorScheme.primary, fontWeight: FontWeight.w800)),
                      if (type.trim().isNotEmpty) const SizedBox(height: 8),
                      Text(message),
                    ],
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

