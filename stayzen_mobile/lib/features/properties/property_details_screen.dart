import 'package:cached_network_image/cached_network_image.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../services/stayzen_repository.dart';

class PropertyDetailsScreen extends StatefulWidget {
  const PropertyDetailsScreen({super.key, required this.propertyId});

  final String propertyId;

  @override
  State<PropertyDetailsScreen> createState() => _PropertyDetailsScreenState();
}

class _PropertyDetailsScreenState extends State<PropertyDetailsScreen> {
  final _repo = StayZenRepository();
  bool _busy = false;
  Map<String, dynamic>? _selectedUnit;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Scaffold(
      body: FutureBuilder<Map<String, dynamic>?>(
        future: _repo.getPost(widget.propertyId),
        builder: (context, snap) {
          if (snap.hasError) return const Center(child: Text('Failed to load property.'));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());

          final p = snap.data;
          if (p == null) return const Center(child: Text('Property not found.'));

          final title = (p['propertyName'] ?? p['name'] ?? 'Premium Stay').toString();
          final desc = (p['description'] ?? p['about'] ?? 'No description available.').toString();
          final city = (p['city'] ?? '').toString();
          final area = (p['colonyArea'] ?? '').toString();
          final location = [area, city].where((e) => e.trim().isNotEmpty).join(', ');
          
          final dynamic imagesData = p['imageUrls'] ?? p['images'];
          final List<String> images = imagesData is List ? imagesData.map((e) => e.toString()).toList() : [];
          if (images.isEmpty && (p['imageUrl'] ?? p['img']) != null) {
            images.add((p['imageUrl'] ?? p['img']).toString());
          }

          final bhks = p['bhkAllocations'] as List? ?? [];
          final rooms = p['roomConfigurations'] as List? ?? [];
          
          if (_selectedUnit == null) {
            if (bhks.isNotEmpty) _selectedUnit = Map<String, dynamic>.from(bhks.first);
            else if (rooms.isNotEmpty) _selectedUnit = Map<String, dynamic>.from(rooms.first);
          }

          final displayPrice = _selectedUnit?['pricePerUnit'] ?? _selectedUnit?['rentAmount'] ?? p['rent'] ?? p['price'] ?? 'Request';

          return CustomScrollView(
            slivers: [
              SliverAppBar(
                expandedHeight: 300,
                pinned: true,
                flexibleSpace: FlexibleSpaceBar(
                  background: images.isNotEmpty
                      ? PageView.builder(
                          itemCount: images.length,
                          itemBuilder: (context, i) => CachedNetworkImage(
                            imageUrl: images[i],
                            fit: BoxFit.cover,
                          ),
                        )
                      : Container(color: cs.surfaceVariant),
                ),
                actions: [
                  IconButton(
                    onPressed: () => _handleToggleFavorite(p, title, location, displayPrice.toString(), images.firstOrNull),
                    icon: const Icon(Icons.favorite_border),
                  ),
                  IconButton(
                    onPressed: () {},
                    icon: const Icon(Icons.share_outlined),
                  ),
                ],
              ),
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(8)),
                            child: Text(p['type'] ?? 'StayZen Verified', style: TextStyle(color: cs.primary, fontSize: 11, fontWeight: FontWeight.w900)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(title, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900, letterSpacing: -0.5)),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Icon(Icons.location_on_outlined, size: 16, color: cs.primary),
                          const SizedBox(width: 4),
                          Text(location.isEmpty ? 'StayZen Residence' : location, style: TextStyle(color: cs.onSurfaceVariant, fontWeight: FontWeight.w600)),
                        ],
                      ),
                      const SizedBox(height: 24),
                      if (bhks.isNotEmpty || rooms.isNotEmpty) ...[
                        Text('Available Configurations', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                        const SizedBox(height: 12),
                        SizedBox(
                          height: 60,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: [
                              ...bhks.map((b) => _UnitChip(
                                label: b['bhkType']?.toString() ?? 'Unit',
                                price: '₹${b['pricePerUnit']}',
                                selected: _selectedUnit?['bhkType'] == b['bhkType'],
                                onTap: () => setState(() => _selectedUnit = Map<String, dynamic>.from(b)),
                              )),
                              ...rooms.map((r) => _UnitChip(
                                label: r['type']?.toString() ?? 'Room',
                                price: '₹${r['rentAmount']}',
                                selected: _selectedUnit?['type'] == r['type'],
                                onTap: () => setState(() => _selectedUnit = Map<String, dynamic>.from(r)),
                              )),
                            ],
                          ),
                        ),
                        const SizedBox(height: 24),
                      ],
                      const Text('About this property', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                      const SizedBox(height: 10),
                      Text(desc, style: TextStyle(color: cs.onSurfaceVariant, height: 1.5)),
                      const SizedBox(height: 24),
                      const Text('Amenities', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                      const SizedBox(height: 12),
                      _AmenitiesGrid(p: p),
                      const SizedBox(height: 100),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
      bottomSheet: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        decoration: BoxDecoration(
          color: cs.surface,
          boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 10, offset: const Offset(0, -2))],
        ),
        child: SafeArea(
          child: Row(
            children: [
              Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Starting from', style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12, fontWeight: FontWeight.w600)),
                  StreamBuilder(
                    stream: Stream.value(_selectedUnit),
                    builder: (context, _) {
                      final price = _selectedUnit?['pricePerUnit'] ?? _selectedUnit?['rentAmount'] ?? '...';
                      return Text('₹$price', style: TextStyle(color: cs.primary, fontSize: 20, fontWeight: FontWeight.w900));
                    }
                  ),
                ],
              ),
              const Spacer(),
              SizedBox(
                height: 50,
                width: 160,
                child: FilledButton(
                  onPressed: () => _showBookingModal(context),
                  style: FilledButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
                  child: const Text('Book Now', style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _handleToggleFavorite(Map<String, dynamic> p, String title, String location, String price, String? img) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Please sign in.')));
      return;
    }
    setState(() => _busy = true);
    try {
      await _repo.toggleFavorite(postId: widget.propertyId, postData: {
        'propertyName': title,
        'location': location,
        'rent': price,
        'imageUrl': img,
      });
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Updated favorites')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _showBookingModal(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        height: MediaQuery.of(context).size.height * 0.7,
        decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Reserve Your Stay', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 22)),
            const SizedBox(height: 8),
            const Text('Complete the details to proceed to payment.', style: TextStyle(color: Colors.grey)),
            const SizedBox(height: 24),
            TextFormField(decoration: const InputDecoration(labelText: 'Full Name', prefixIcon: Icon(Icons.person_outline))),
            const SizedBox(height: 16),
            TextFormField(decoration: const InputDecoration(labelText: 'Phone Number', prefixIcon: Icon(Icons.phone_outlined)), keyboardType: TextInputType.phone),
            const SizedBox(height: 16),
            TextFormField(decoration: const InputDecoration(labelText: 'Move-in Date', prefixIcon: Icon(Icons.calendar_today_outlined)), readOnly: true, onTap: () {}),
            const Spacer(),
            SizedBox(
              width: double.infinity,
              height: 54,
              child: FilledButton(
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Proceeding to Secure Payment...')));
                  Navigator.pop(context);
                },
                child: const Text('Proceed to Payment', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _UnitChip extends StatelessWidget {
  const _UnitChip({required this.label, required this.price, required this.selected, required this.onTap});
  final String label;
  final String price;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(right: 12),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? cs.primary : cs.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: selected ? cs.primary : cs.outlineVariant),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(label, style: TextStyle(color: selected ? Colors.white : cs.onSurface, fontWeight: FontWeight.w900, fontSize: 13)),
            Text(price, style: TextStyle(color: selected ? Colors.white70 : cs.primary, fontWeight: FontWeight.w700, fontSize: 11)),
          ],
        ),
      ),
    );
  }
}

class _AmenitiesGrid extends StatelessWidget {
  const _AmenitiesGrid({required this.p});
  final Map<String, dynamic> p;

  @override
  Widget build(BuildContext context) {
    final list = <Map<String, dynamic>>[];
    if (p['wifiAvailable'] == 'Yes') list.add({'icon': Icons.wifi, 'label': 'WiFi'});
    if (p['powerBackup'] == 'Yes') list.add({'icon': Icons.bolt, 'label': 'Power'});
    if (p['parkingSpace'] == 'Yes') list.add({'icon': Icons.directions_car, 'label': 'Parking'});
    if (p['cctvSecurity'] == 'Yes') list.add({'icon': Icons.security, 'label': 'CCTV'});
    if (p['isProvidingAC'] == 'Yes') list.add({'icon': Icons.ac_unit, 'label': 'AC'});
    if (p['liftAvailable'] == 'Yes') list.add({'icon': Icons.elevator, 'label': 'Lift'});

    if (list.isEmpty) return const Text('Check with owner for specific amenities.');

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 3, childAspectRatio: 2.5),
      itemCount: list.length,
      itemBuilder: (context, i) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(list[i]['icon'] as IconData, size: 16, color: Theme.of(context).colorScheme.primary),
          const SizedBox(width: 6),
          Text(list[i]['label'] as String, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12)),
        ],
      ),
    );
  }
}
