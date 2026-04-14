import 'package:flutter/material.dart';
import '../../services/stayzen_repository.dart';

class BookingsScreen extends StatelessWidget {
  const BookingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();
    final cs = Theme.of(context).colorScheme;

    return StreamBuilder<List<Map<String, dynamic>>>(
      stream: repo.watchUserBookings(),
      builder: (context, snap) {
        if (snap.hasError) return const Center(child: Text('Failed to load bookings.'));
        if (!snap.hasData) return const Center(child: CircularProgressIndicator());

        final items = snap.data!;
        if (items.isEmpty) {
          return const _EmptyState(
            title: 'No stays found',
            message: 'Your upcoming and past stays will be available here once you book a property.',
          );
        }

        items.sort((a, b) => (b['createdAt'] ?? '').toString().compareTo((a['createdAt'] ?? '').toString()));

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: items.length,
          itemBuilder: (context, i) {
            final b = items[i];
            final name = (b['propertyName'] ?? b['property'] ?? 'StayZen Residence').toString();
            final status = (b['status'] ?? 'Advance Paid').toString();
            final unit = (b['unitDetails'] ?? b['type'] ?? 'Standard').toString();
            final moveIn = (b['moveInDate'] ?? 'Date not set').toString();

            return Card(
              margin: const EdgeInsets.only(bottom: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        _StatusBadge(status: status),
                        Text(
                          '₹${b['advance'] ?? b['paidAmount'] ?? '0'} paid',
                          style: TextStyle(fontWeight: FontWeight.w900, color: cs.primary, fontSize: 13),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Text(
                      name,
                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 18, letterSpacing: -0.5),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Unit: $unit',
                      style: TextStyle(color: cs.onSurfaceVariant, fontWeight: FontWeight.w700, fontSize: 13),
                    ),
                    const Divider(height: 32),
                    Row(
                      children: [
                        _DetailItem(icon: Icons.calendar_today_rounded, label: 'Move-in', value: moveIn),
                        const Spacer(),
                        _DetailItem(icon: Icons.confirmation_number_outlined, label: 'Booking ID', value: b['id']?.toString().substring(0, 8).toUpperCase() ?? 'PENDING'),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status});
  final String status;

  @override
  Widget build(BuildContext context) {
    Color color = Colors.blue;
    if (status.toLowerCase().contains('paid')) color = const Color(0xFF1AA79C);
    if (status.toLowerCase().contains('canceled')) color = Colors.red;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: color.withOpacity(0.12), borderRadius: BorderRadius.circular(8)),
      child: Text(
        status.toUpperCase(),
        style: TextStyle(color: color, fontWeight: FontWeight.w900, fontSize: 10, letterSpacing: 0.5),
      ),
    );
  }
}

class _DetailItem extends StatelessWidget {
  const _DetailItem({required this.icon, required this.label, required this.value});
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(color: Theme.of(context).colorScheme.surfaceVariant, borderRadius: BorderRadius.circular(8)),
          child: Icon(icon, size: 14, color: Theme.of(context).colorScheme.primary),
        ),
        const SizedBox(width: 10),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.grey)),
            Text(value, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
          ],
        ),
      ],
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({required this.title, required this.message});
  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.house_siding_rounded, size: 64, color: Theme.of(context).colorScheme.primary.withOpacity(0.2)),
            const SizedBox(height: 20),
            Text(title, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600, color: Colors.grey)),
          ],
        ),
      ),
    );
  }
}
