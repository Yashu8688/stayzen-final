// GENERATED-LIKE FILE (placeholder)
//
// This repo previously didn't include a Flutter Firebase config.
// Replace this with `flutterfire configure` output when available.
//
// The values below are copied from the existing web configs used by
// `stayzen-users` / `stayzen-custmer`. They are sufficient for web,
// but Android/iOS should be configured via FlutterFire for correct appId.

import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;

    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return webLikeAndroid;
      case TargetPlatform.iOS:
        return webLikeIos;
      case TargetPlatform.macOS:
        return webLikeIos;
      case TargetPlatform.windows:
        return web;
      case TargetPlatform.linux:
        return web;
      case TargetPlatform.fuchsia:
        return web;
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyA2-Pnc7p8NvjEhIB0ZVh64DifRDeS0FSE',
    appId: '1:538053550578:web:b093963a84778e46804b6b',
    messagingSenderId: '538053550578',
    projectId: 'stayzen-dcc00',
    authDomain: 'stayzen-dcc00.firebaseapp.com',
    storageBucket: 'stayzen-dcc00.firebasestorage.app',
    measurementId: 'G-13LDES39TP',
  );

  // Placeholders for mobile until FlutterFire is configured.
  static const FirebaseOptions webLikeAndroid = FirebaseOptions(
    apiKey: 'AIzaSyA2-Pnc7p8NvjEhIB0ZVh64DifRDeS0FSE',
    appId: '1:538053550578:web:b093963a84778e46804b6b',
    messagingSenderId: '538053550578',
    projectId: 'stayzen-dcc00',
    storageBucket: 'stayzen-dcc00.firebasestorage.app',
  );

  static const FirebaseOptions webLikeIos = FirebaseOptions(
    apiKey: 'AIzaSyA2-Pnc7p8NvjEhIB0ZVh64DifRDeS0FSE',
    appId: '1:538053550578:web:b093963a84778e46804b6b',
    messagingSenderId: '538053550578',
    projectId: 'stayzen-dcc00',
    storageBucket: 'stayzen-dcc00.firebasestorage.app',
    iosBundleId: 'com.stayzen.app',
  );
}

