import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/auth_screen.dart';
import '../features/blogs/blog_details_screen.dart';
import '../features/blogs/blogs_screen.dart';
import '../features/chats/chat_thread_screen.dart';
import '../features/chats/chats_screen.dart';
import '../features/explore/explore_screen.dart';
import '../features/favorites/favorites_screen.dart';
import '../features/help/help_screen.dart';
import '../features/home/dashboard_screen.dart';
import '../features/home/home_shell.dart';
import '../features/notifications/notifications_screen.dart';
import '../features/payments/payments_screen.dart';
import '../features/properties/property_details_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/roommates/roommates_screen.dart';
import '../features/stays/bookings_screen.dart';

GoRouter createRouter() {
  final firebaseReady = Firebase.apps.isNotEmpty;

  return GoRouter(
    initialLocation: '/auth',
    refreshListenable: firebaseReady
        ? GoRouterRefreshStream(FirebaseAuth.instance.authStateChanges())
        : null,
    redirect: (context, state) {
      if (!firebaseReady) return null;

      final user = FirebaseAuth.instance.currentUser;
      final goingToAuth = state.matchedLocation == '/auth';

      if (user == null && state.matchedLocation != '/auth') return '/auth';
      if (goingToAuth && user != null) return '/dashboard';
      return null;
    },
    routes: [
      ShellRoute(
        builder: (context, state, child) => HomeShell(child: child),
        routes: [
          GoRoute(
            path: '/',
            pageBuilder: (context, state) => const NoTransitionPage(child: ExploreScreen()),
          ),
          GoRoute(
            path: '/dashboard',
            pageBuilder: (context, state) => const NoTransitionPage(child: DashboardScreen()),
          ),
          GoRoute(
            path: '/profile',
            pageBuilder: (context, state) => const NoTransitionPage(child: ProfileScreen()),
          ),
          GoRoute(
            path: '/bookings',
            pageBuilder: (context, state) => const NoTransitionPage(child: BookingsScreen()),
          ),
          GoRoute(
            path: '/payments',
            pageBuilder: (context, state) => const NoTransitionPage(child: PaymentsScreen()),
          ),
          GoRoute(
            path: '/favorites',
            pageBuilder: (context, state) => const NoTransitionPage(child: FavoritesScreen()),
          ),
          GoRoute(
            path: '/chats',
            pageBuilder: (context, state) => const NoTransitionPage(child: ChatsScreen()),
          ),
          GoRoute(
            path: '/notifications',
            builder: (context, state) => const NotificationsScreen(),
          ),
          GoRoute(
            path: '/help',
            builder: (context, state) => const HelpScreen(),
          ),
          GoRoute(
            path: '/roommates',
            builder: (context, state) => const RoommatesScreen(),
          ),
          GoRoute(
            path: '/blogs',
            builder: (context, state) => const BlogsScreen(),
          ),
        ],
      ),
      GoRoute(
        path: '/chat/:id',
        builder: (context, state) => ChatThreadScreen(chatId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/auth',
        builder: (context, state) => const AuthScreen(),
      ),
      GoRoute(
        path: '/property/:id',
        builder: (context, state) => PropertyDetailsScreen(propertyId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/blog/:id',
        builder: (context, state) => BlogDetailsScreen(blogId: state.pathParameters['id']!),
      ),
    ],
    errorBuilder: (context, state) => Scaffold(
      appBar: AppBar(title: const Text('StayZen')),
      body: Center(child: Text(state.error?.toString() ?? 'Unknown error')),
    ),
  );
}

class GoRouterRefreshStream extends ChangeNotifier {
  GoRouterRefreshStream(Stream<dynamic> stream) {
    _subscription = stream.asBroadcastStream().listen((_) => notifyListeners());
  }

  late final StreamSubscription<dynamic> _subscription;

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }
}

