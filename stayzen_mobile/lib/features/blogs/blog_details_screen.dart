import 'package:flutter/material.dart';

import '../../services/stayzen_repository.dart';

class BlogDetailsScreen extends StatelessWidget {
  const BlogDetailsScreen({super.key, required this.blogId});

  final String blogId;

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();

    return Scaffold(
      appBar: AppBar(title: const Text('Blog')),
      body: FutureBuilder<Map<String, dynamic>?>(
        future: repo.getBlog(blogId),
        builder: (context, snap) {
          if (snap.hasError) return const Center(child: Text('Failed to load blog.'));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());
          final b = snap.data;
          if (b == null) return const Center(child: Text('Blog not found.'));

          final title = (b['title'] ?? 'Blog').toString();
          final body = (b['content'] ?? b['body'] ?? b['description'] ?? '').toString();

          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
            children: [
              Text(title, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text(body.isEmpty ? 'No content.' : body),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

