import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../services/stayzen_repository.dart';

class FavoritesScreen extends StatelessWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();

    return StreamBuilder<List<Map<String, dynamic>>>(
      stream: repo.watchUserFavorites(),
      builder: (context, snap) {
        if (snap.hasError) return const Center(child: Text('Failed to load favorites.'));
        if (!snap.hasData) return const Center(child: CircularProgressIndicator());

        final favs = snap.data!;
        if (favs.isEmpty) {
          return const Center(child: Text('No favorites yet.'));
        }

        return ListView.separated(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
          itemCount: favs.length,
          separatorBuilder: (_, __) => const SizedBox(height: 10),
          itemBuilder: (context, i) {
            final f = favs[i];
            final propId = (f['propertyId'] ?? '').toString();
            final data = (f['propertyData'] is Map) ? (f['propertyData'] as Map).cast<String, dynamic>() : <String, dynamic>{};
            final title = (data['name'] ?? 'Stay').toString();
            final location = (data['location'] ?? '').toString();
            final rent = (data['rent'] ?? '').toString();
            final imageUrl = (data['image'] ?? '').toString();

            return InkWell(
              onTap: () => context.push('/property/$propId'),
              borderRadius: BorderRadius.circular(16),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: SizedBox(
                          width: 72,
                          height: 72,
                          child: imageUrl.trim().isEmpty
                              ? Container(color: Theme.of(context).colorScheme.surfaceContainerHighest, child: const Icon(Icons.image_outlined))
                              : CachedNetworkImage(
                                  imageUrl: imageUrl,
                                  fit: BoxFit.cover,
                                  placeholder: (_, __) => Container(color: Theme.of(context).colorScheme.surfaceContainerHighest),
                                  errorWidget: (_, __, ___) => Container(color: Theme.of(context).colorScheme.surfaceContainerHighest, child: const Icon(Icons.broken_image_outlined)),
                                ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w900)),
                            const SizedBox(height: 4),
                            Text(location, maxLines: 1, overflow: TextOverflow.ellipsis),
                            const SizedBox(height: 8),
                            Text(rent.isEmpty ? 'Price on request' : rent, style: TextStyle(color: Theme.of(context).colorScheme.primary, fontWeight: FontWeight.w800)),
                          ],
                        ),
                      ),
                      const Icon(Icons.chevron_right),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }
}

