import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class HomeShell extends StatelessWidget {
  const HomeShell({super.key, required this.child});

  final Widget child;

  int _indexForLocation(String location) {
    if (location.startsWith('/dashboard')) return 0;
    if (location.startsWith('/bookings')) return 2;
    if (location.startsWith('/payments')) return 3;
    if (location.startsWith('/chats')) return 4;
    if (location.startsWith('/profile')) return 5;
    return 1; // Explore
  }

  void _goForIndex(BuildContext context, int index) {
    switch (index) {
      case 0:
        context.go('/dashboard');
        break;
      case 1:
        context.go('/');
        break;
      case 2:
        context.go('/bookings');
        break;
      case 3:
        context.go('/payments');
        break;
      case 4:
        context.go('/chats');
        break;
      case 5:
        context.go('/profile');
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final location = GoRouterState.of(context).matchedLocation;
    final currentIndex = _indexForLocation(location);
    final firebaseReady = Firebase.apps.isNotEmpty;
    final user = firebaseReady ? FirebaseAuth.instance.currentUser : null;

    return Scaffold(
      appBar: AppBar(
        title: const Text('StayZen'),
        actions: [
          IconButton(
            tooltip: 'Blogs',
            onPressed: () => context.push('/blogs'),
            icon: const Icon(Icons.article_outlined),
          ),
          IconButton(
            tooltip: 'Help',
            onPressed: () => context.push('/help'),
            icon: const Icon(Icons.help_outline),
          ),
          IconButton(
            tooltip: 'Notifications',
            onPressed: user == null ? null : () => context.push('/notifications'),
            icon: const Icon(Icons.notifications_outlined),
          ),
        ],
      ),
      drawer: Drawer(
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            DrawerHeader(
              decoration: BoxDecoration(color: Theme.of(context).colorScheme.primary),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  const Text('StayZen', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: Colors.white)),
                  const SizedBox(height: 6),
                  Text(
                    user?.email ?? 'Guest mode',
                    style: const TextStyle(color: Colors.white70),
                  ),
                ],
              ),
            ),
            ListTile(
              leading: const Icon(Icons.home_outlined),
              title: const Text('Home'),
              onTap: () => context.go('/dashboard'),
            ),
            ListTile(
              leading: const Icon(Icons.explore_outlined),
              title: const Text('Explore'),
              onTap: () => context.go('/'),
            ),
            ListTile(
              leading: const Icon(Icons.favorite_border),
              title: const Text('Favorites'),
              onTap: () => context.go('/favorites'),
            ),
            ListTile(
              leading: const Icon(Icons.calendar_month_outlined),
              title: const Text('My Stays'),
              onTap: () => context.go('/bookings'),
            ),
            ListTile(
              leading: const Icon(Icons.payments_outlined),
              title: const Text('Payments'),
              onTap: () => context.go('/payments'),
            ),
            ListTile(
              leading: const Icon(Icons.forum_outlined),
              title: const Text('Chats'),
              onTap: () => context.go('/chats'),
            ),
            ListTile(
              leading: const Icon(Icons.people_outline),
              title: const Text('Roommate Matching'),
              onTap: () => context.push('/roommates'),
            ),
            const Divider(),
            ListTile(
              leading: const Icon(Icons.person_outline),
              title: const Text('Profile'),
              onTap: () => context.go('/profile'),
            ),
            if (user == null)
              ListTile(
                leading: const Icon(Icons.login),
                title: const Text('Sign in'),
                onTap: () => context.go('/auth'),
              )
            else
              ListTile(
                leading: const Icon(Icons.logout),
                title: const Text('Sign out'),
                onTap: () async {
                  if (firebaseReady) await FirebaseAuth.instance.signOut();
                  if (context.mounted) context.go('/');
                },
              ),
          ],
        ),
      ),
      body: child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: currentIndex,
        onDestinationSelected: (i) => _goForIndex(context, i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.explore_outlined), label: 'Explore'),
          NavigationDestination(icon: Icon(Icons.calendar_month_outlined), label: 'Stays'),
          NavigationDestination(icon: Icon(Icons.payments_outlined), label: 'Payments'),
          NavigationDestination(icon: Icon(Icons.forum_outlined), label: 'Chats'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
        ],
      ),
    );
  }
}

