import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

// Match `stayzen-users/src/index.css` tokens.
const _primary = Color(0xFF1AA79C);
const _primaryLight = Color(0xFFE6F6F5);
const _secondary = Color(0xFF0F172A);
const _bgMain = Color(0xFFF8FAFC);
const _textMuted = Color(0xFF64748B);

ThemeData lightTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(seedColor: _primary, brightness: Brightness.light).copyWith(
      primary: _primary,
      secondary: _secondary,
      surface: Colors.white,
    ),
  );

  return base.copyWith(
    scaffoldBackgroundColor: _bgMain,
    appBarTheme: base.appBarTheme.copyWith(backgroundColor: Colors.transparent, elevation: 0, centerTitle: false),
    textTheme: GoogleFonts.plusJakartaSansTextTheme(base.textTheme).apply(bodyColor: _secondary, displayColor: _secondary),
    cardTheme: base.cardTheme.copyWith(
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: base.colorScheme.outlineVariant)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: base.colorScheme.outlineVariant)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: _primary, width: 2)),
      hintStyle: const TextStyle(color: _textMuted),
    ),
    chipTheme: base.chipTheme.copyWith(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      side: BorderSide(color: base.colorScheme.outlineVariant),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: _primary,
        foregroundColor: Colors.white,
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 18),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w800),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: _secondary,
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 18),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        side: BorderSide(color: base.colorScheme.outlineVariant),
        textStyle: const TextStyle(fontWeight: FontWeight.w800),
      ),
    ),
    navigationBarTheme: base.navigationBarTheme.copyWith(
      backgroundColor: Colors.white,
      indicatorColor: _primaryLight,
      labelTextStyle: WidgetStateProperty.all(const TextStyle(fontWeight: FontWeight.w800)),
    ),
  );
}

ThemeData darkTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(seedColor: _primary, brightness: Brightness.dark).copyWith(primary: _primary),
  );

  return base.copyWith(
    scaffoldBackgroundColor: const Color(0xFF0B1214),
    textTheme: GoogleFonts.plusJakartaSansTextTheme(base.textTheme),
    cardTheme: base.cardTheme.copyWith(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
  );
}

