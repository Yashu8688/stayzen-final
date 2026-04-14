import 'package:flutter/material.dart';

import 'router.dart';
import 'theme.dart';

class StayZenApp extends StatelessWidget {
  const StayZenApp({super.key});

  @override
  Widget build(BuildContext context) {
    final router = createRouter();

    return MaterialApp.router(
      title: 'StayZen',
      theme: lightTheme(),
      darkTheme: darkTheme(),
      themeMode: ThemeMode.system,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
    );
  }
}

