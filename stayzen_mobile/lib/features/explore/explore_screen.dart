import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';

import '../../services/stayzen_repository.dart';

class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key});

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  final _repo = StayZenRepository();

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return RefreshIndicator(
      onRefresh: () async {
        await Future<void>.delayed(const Duration(milliseconds: 250));
      },
      child: StreamBuilder<List<Map<String, dynamic>>>(
        stream: _repo.watchPosts(limit: 40),
        builder: (context, snap) {
          if (snap.hasError) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                const SizedBox(height: 100),
                Center(
                  child: Column(
                    children: [
                      Icon(Icons.wifi_off_rounded, size: 64, color: cs.primary.withOpacity(0.2)),
                      const SizedBox(height: 16),
                      Text('No Connection', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w900)),
                      const SizedBox(height: 8),
                      const Text(
                        'Check your setup or Firebase configuration.',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ],
            );
          }

          if (!snap.hasData) {
            return const Center(child: CircularProgressIndicator());
          }

          final posts = snap.data!;
          if (posts.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                const SizedBox(height: 100),
                Center(
                  child: Column(
                    children: [
                      Icon(Icons.house_siding_rounded, size: 64, color: cs.primary.withOpacity(0.2)),
                      const SizedBox(height: 16),
                      Text('No Properties Found', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w900)),
                      const SizedBox(height: 8),
                      const Text('Searching for available properties...', style: TextStyle(fontWeight: FontWeight.w600)),
                    ],
                  ),
                ),
              ],
            );
          }

          return CustomScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            slivers: [
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('StayZen', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w900, color: cs.primary, letterSpacing: -1)),
                          Text('Ready for your next stay?', style: TextStyle(color: cs.onSurfaceVariant, fontWeight: FontWeight.w700)),
                        ],
                      ),
                      SvgPicture.asset('assets/images/logo.svg', width: 44, height: 44, colorFilter: ColorFilter.mode(cs.primary, BlendMode.srcIn)),
                    ],
                  ),
                ),
              ),
              SliverPadding(
                padding: const EdgeInsets.all(16),
                sliver: SliverGrid(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    childAspectRatio: 0.8,
                    crossAxisSpacing: 14,
                    mainAxisSpacing: 14,
                  ),
                  delegate: SliverChildBuilderDelegate(
                    (context, index) {
                      final p = posts[index];
                      final id = (p['id'] ?? p['propertyId'] ?? '').toString();
                      final title = (p['propertyName'] ?? p['name'] ?? 'Property').toString();
                      final city = (p['city'] ?? '').toString();
                      final area = (p['colonyArea'] ?? '').toString();
                      final location = [area, city].where((e) => e.trim().isNotEmpty).join(', ');

                      final dynamic images = p['imageUrls'] ?? p['images'];
                      String? imageUrl = (images is List && images.isNotEmpty) ? images.first.toString() : (p['imageUrl'] ?? p['img'])?.toString();
                      final rent = (p['dailyRent'] ?? p['monthlyRent'] ?? p['rent'] ?? p['price'] ?? p['amount'])?.toString();

                      return _PropertyCard(
                        id: id,
                        title: title,
                        location: location,
                        rent: rent,
                        imageUrl: imageUrl,
                        onTap: () => context.push('/property/$id'),
                      );
                    },
                    childCount: posts.length,
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _PropertyCard extends StatelessWidget {
  const _PropertyCard({
    required this.id,
    required this.title,
    required this.location,
    required this.onTap,
    this.rent,
    this.imageUrl,
  });

  final String id;
  final String title;
  final String location;
  final String? rent;
  final String? imageUrl;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: cs.outlineVariant.withOpacity(0.5)),
          boxShadow: [
            BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 10, offset: const Offset(0, 4)),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Stack(
                children: [
                  Positioned.fill(
                    child: ClipRRect(
                      borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                      child: imageUrl == null || imageUrl!.isEmpty
                          ? Container(color: cs.primary.withOpacity(0.1), child: Icon(Icons.apartment_rounded, color: cs.primary))
                          : CachedNetworkImage(
                              imageUrl: imageUrl!,
                              fit: BoxFit.cover,
                              errorWidget: (_, __, ___) => Container(color: cs.primary.withOpacity(0.1), child: Icon(Icons.broken_image_rounded, color: cs.primary)),
                            ),
                    ),
                  ),
                  if (rent != null)
                    Positioned(
                      top: 10,
                      right: 10,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: BackdropFilter(
                          filter: ColorFilter.mode(Colors.black.withOpacity(0.2), BlendMode.dstIn),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: Colors.black.withOpacity(0.7),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text('₹$rent', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 12)),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Icon(Icons.location_pin, size: 12, color: cs.primary),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          location.isEmpty ? 'Hitech City' : location,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: cs.onSurfaceVariant, fontSize: 11, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}


