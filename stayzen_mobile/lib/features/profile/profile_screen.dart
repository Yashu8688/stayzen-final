import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = FirebaseAuth.instance.currentUser;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      children: [
        Text(
          'Dashboard',
          style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
        ),
        const SizedBox(height: 10),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 24,
                  child: Text((user?.email ?? 'G').trim().isEmpty ? 'G' : (user?.email ?? 'G')[0].toUpperCase()),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.isAnonymous == true ? 'Guest (temporary)' : (user?.email ?? 'Guest'),
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        user == null ? 'Not signed in' : 'UID: ${user.uid}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        _QuickLink(
          icon: Icons.calendar_month_outlined,
          title: 'My Stays',
          subtitle: 'Bookings history & status',
          onTap: () => context.go('/bookings'),
        ),
        _QuickLink(
          icon: Icons.payments_outlined,
          title: 'Payments',
          subtitle: 'Advance & rent payments',
          onTap: () => context.go('/payments'),
        ),
        _QuickLink(
          icon: Icons.favorite_border,
          title: 'Favorites',
          subtitle: 'Saved stays',
          onTap: () => context.go('/favorites'),
        ),
        _QuickLink(
          icon: Icons.forum_outlined,
          title: 'Chats',
          subtitle: 'Messages with owners / roommates',
          onTap: () => context.go('/chats'),
        ),
        _QuickLink(
          icon: Icons.notifications_outlined,
          title: 'Notifications',
          subtitle: 'Updates and alerts',
          onTap: () => context.push('/notifications'),
        ),
        const SizedBox(height: 12),
        if (user == null)
          FilledButton(
            onPressed: () => context.go('/auth'),
            child: const Text('Sign in'),
          )
        else
          OutlinedButton(
            onPressed: () async {
              await FirebaseAuth.instance.signOut();
              if (context.mounted) context.go('/');
            },
            child: const Text('Sign out'),
          ),
      ],
    );
  }
}

class _QuickLink extends StatelessWidget {
  const _QuickLink({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 20,
                  child: Icon(icon),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 3),
                      Text(subtitle, style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

