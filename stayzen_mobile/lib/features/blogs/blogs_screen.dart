import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../services/stayzen_repository.dart';

class BlogsScreen extends StatelessWidget {
  const BlogsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();

    return Scaffold(
      appBar: AppBar(title: const Text('Blogs')),
      body: StreamBuilder<List<Map<String, dynamic>>>(
        stream: repo.watchBlogs(),
        builder: (context, snap) {
          if (snap.hasError) return const Center(child: Text('Failed to load blogs.'));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());

          final items = snap.data!;
          if (items.isEmpty) return const Center(child: Text('No blogs found.'));

          return ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            itemCount: items.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (context, i) {
              final b = items[i];
              final id = (b['id'] ?? '').toString();
              final title = (b['title'] ?? 'Blog').toString();
              final subtitle = (b['subtitle'] ?? b['excerpt'] ?? '').toString();

              return Card(
                child: ListTile(
                  title: Text(title, style: const TextStyle(fontWeight: FontWeight.w900)),
                  subtitle: subtitle.trim().isEmpty ? null : Text(subtitle, maxLines: 2, overflow: TextOverflow.ellipsis),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/blog/$id'),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

