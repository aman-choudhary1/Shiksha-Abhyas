import 'package:flutter/material.dart';

/// Central design tokens + ThemeData.
/// Values mirror the web app's `index.css` (:root variables).
class AppColors {
  AppColors._();

  // Surfaces
  static const bg = Color(0xFFF6F4EE); // warm off-white canvas
  static const surface = Colors.white;
  static const surface2 = Color(0xFFEFEDE6);
  static const surfaceSoft = Color(0xFFFAF9F5);
  static const border = Color(0xFFE7E9E6);

  // Ink: deep navy for hero cards, splash and dark surfaces
  static const ink = Color(0xFF0B1B2B);
  static const inkSoft = Color(0xFF12304A);

  // Brand
  static const primary = Color(0xFF0F766E); // teal
  static const primaryDeep = Color(0xFF0B5A54);
  static const primaryEnd = Color(0xFF2DD4BF); // bright teal accent
  static const orchid = Color(0xFF7FE3D5);
  static const tealTint = Color(0xFFDDF3EF); // light teal wash

  // Semantic
  static const success = Color(0xFF059669);
  static const warning = Color(0xFFD97706);
  static const danger = Color(0xFFDC2626);

  // Text
  static const text = Color(0xFF0B1B2B);
  static const textMuted = Color(0xFF5B6B7B);
  static const textDim = Color(0xFF7A8896);
  static const hint = Color(0xFF9AA7B4);

  // Role accents
  static const rose = Color(0xFFE11D48);
  static const teacher = Color(0xFF0F766E);
  static const student = Color(0xFF2F6FDE);
  static const parent = Color(0xFFD97706);

  /// Soft tinted background for an accent color (badges, icon chips).
  static Color tint(Color c, [double opacity = 0.1]) =>
      c.withValues(alpha: opacity);

  static const primaryGradient = LinearGradient(
    colors: [primary, Color(0xFF14877E)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}

class AppRadius {
  AppRadius._();
  static const sm = 10.0;
  static const md = 14.0;
  static const lg = 24.0;
  static const xl = 32.0;
}

class AppShadows {
  AppShadows._();
  static final card = [
    BoxShadow(
      color: const Color(0xFF28323C).withValues(alpha: 0.05),
      blurRadius: 18,
      offset: const Offset(0, 8),
    ),
  ];
  static final primary = [
    BoxShadow(
      color: AppColors.primary.withValues(alpha: 0.25),
      blurRadius: 18,
      offset: const Offset(0, 6),
    ),
  ];
}

class AppText {
  AppText._();
  static const heading = 'Outfit';
  static const body = 'Inter';

  static const h1 = TextStyle(
    fontFamily: heading,
    fontSize: 26,
    fontWeight: FontWeight.w700,
    color: AppColors.text,
    height: 1.2,
  );
  static const h2 = TextStyle(
    fontFamily: heading,
    fontSize: 20,
    fontWeight: FontWeight.w700,
    color: AppColors.text,
    height: 1.25,
  );
  static const h3 = TextStyle(
    fontFamily: heading,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: AppColors.text,
    height: 1.3,
  );
  static const bodyText = TextStyle(
    fontFamily: body,
    fontSize: 14,
    color: AppColors.textMuted,
    height: 1.5,
  );
  static const small = TextStyle(
    fontFamily: body,
    fontSize: 12,
    color: AppColors.textDim,
    height: 1.4,
  );
  static const label = TextStyle(
    fontFamily: heading,
    fontSize: 13,
    fontWeight: FontWeight.w600,
    color: AppColors.textMuted,
  );
}

class AppTheme {
  AppTheme._();

  static ThemeData get light {
    final scheme =
        ColorScheme.fromSeed(
          seedColor: AppColors.primary,
          brightness: Brightness.light,
        ).copyWith(
          primary: AppColors.primary,
          secondary: AppColors.orchid,
          surface: AppColors.surface,
          error: AppColors.danger,
          onSurface: AppColors.text,
          outline: AppColors.border,
        );

    OutlineInputBorder inputBorder(Color color, [double width = 1.5]) =>
        OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.md),
          borderSide: BorderSide(color: color, width: width),
        );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: AppColors.bg,
      fontFamily: AppText.body,
      textTheme: const TextTheme(
        headlineLarge: AppText.h1,
        headlineMedium: AppText.h2,
        titleMedium: AppText.h3,
        bodyMedium: AppText.bodyText,
        bodySmall: AppText.small,
        labelLarge: AppText.label,
      ),
      dividerColor: AppColors.border,
      splashFactory: InkRipple.splashFactory,

      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.text,
        elevation: 0,
        scrolledUnderElevation: 0.5,
        surfaceTintColor: Colors.transparent,
        centerTitle: false,
        titleTextStyle: AppText.h2,
      ),

      cardTheme: CardThemeData(
        color: AppColors.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.lg),
        ),
      ),

      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          minimumSize: const Size.fromHeight(50),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.md),
          ),
          textStyle: const TextStyle(
            fontFamily: AppText.heading,
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.text,
          minimumSize: const Size.fromHeight(50),
          side: const BorderSide(color: AppColors.border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.md),
          ),
          textStyle: const TextStyle(
            fontFamily: AppText.heading,
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.primaryDeep,
          textStyle: const TextStyle(
            fontFamily: AppText.heading,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),

      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surfaceSoft,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 15,
        ),
        hintStyle: const TextStyle(color: AppColors.hint, fontSize: 14),
        prefixIconColor: AppColors.textDim,
        suffixIconColor: AppColors.textDim,
        border: inputBorder(AppColors.border),
        enabledBorder: inputBorder(AppColors.border),
        focusedBorder: inputBorder(AppColors.primary, 1.8),
        errorBorder: inputBorder(AppColors.danger),
      ),

      chipTheme: ChipThemeData(
        backgroundColor: AppColors.surface,
        selectedColor: AppColors.tint(AppColors.primary, 0.12),
        side: const BorderSide(color: AppColors.border),
        showCheckmark: false,
        labelStyle: const TextStyle(
          fontFamily: AppText.heading,
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: AppColors.textMuted,
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),

      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        height: 66,
        indicatorColor: AppColors.tint(AppColors.primary, 0.12),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => TextStyle(
            fontFamily: AppText.heading,
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: states.contains(WidgetState.selected)
                ? AppColors.primaryDeep
                : AppColors.textDim,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            size: 24,
            color: states.contains(WidgetState.selected)
                ? AppColors.primaryDeep
                : AppColors.textDim,
          ),
        ),
      ),

      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(AppRadius.xl),
          ),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.lg),
        ),
        titleTextStyle: AppText.h2,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppColors.text,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.md),
        ),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: AppColors.primary,
      ),
    );
  }
}
