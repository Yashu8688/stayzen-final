import 'package:flutter/material.dart';
import '../../services/stayzen_repository.dart';

class PaymentsScreen extends StatelessWidget {
  const PaymentsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = StayZenRepository();
    final cs = Theme.of(context).colorScheme;

    return StreamBuilder<List<Map<String, dynamic>>>(
      stream: repo.watchUserPayments(),
      builder: (context, snap) {
        if (snap.hasError) return const Center(child: Text('Failed to load transaction history.'));
        if (!snap.hasData) return const Center(child: CircularProgressIndicator());

        final items = snap.data!;
        if (items.isEmpty) {
          return const _EmptyState(
            title: 'No transactions',
            message: 'All your advance payments and monthly rent transactions will be listed here.',
          );
        }

        items.sort((a, b) => (b['createdAt'] ?? '').toString().compareTo((a['createdAt'] ?? '').toString()));

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: items.length,
          itemBuilder: (context, i) {
            final p = items[i];
            final name = (p['propertyName'] ?? p['property'] ?? 'StayZen Payment').toString();
            final status = (p['status'] ?? 'Completed').toString();
            final type = (p['type'] ?? 'Advance').toString();
            final amount = (p['amount'] ?? '0').toString();
            final date = (p['createdAt'] ?? '').toString();

            return Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: cs.outlineVariant.withOpacity(0.5)),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: cs.primary.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(Icons.payments_rounded, color: cs.primary, size: 24),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16, letterSpacing: -0.5)),
                        const SizedBox(height: 2),
                        Text(
                          '$type • ${date.isEmpty ? 'Pending' : date.split('T')[0]}',
                          style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('₹$amount', style: TextStyle(color: cs.primary, fontWeight: FontWeight.w900, fontSize: 18)),
                      Text(
                        status,
                        style: TextStyle(
                          color: status.toLowerCase() == 'completed' ? const Color(0xFF1AA79C) : Colors.orange,
                          fontWeight: FontWeight.w900,
                          fontSize: 10,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            );
          },
        );
      },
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
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.receipt_long_rounded, size: 64, color: Theme.of(context).colorScheme.primary.withOpacity(0.2)),
            const SizedBox(height: 16),
            Text(title, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600, color: Colors.grey)),
          ],
        ),
      ),
    );
  }
}
