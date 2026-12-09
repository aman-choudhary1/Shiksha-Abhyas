import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../models/models.dart';

/// Saved login (one shared instance: `LocalDatabase()`).
class LocalDatabase {
  LocalDatabase._();
  static final LocalDatabase _instance = LocalDatabase._();
  factory LocalDatabase() => _instance;

  static const _storage = FlutterSecureStorage();

  String? accessToken;
  AppUser? user;

  bool get isLoggedIn => accessToken != null && user != null;

  /// Call once in main() to load a previous login.
  static Future<void> initialize() async {
    try {
      final token = await _storage.read(key: 'accessToken');
      final json = await _storage.read(key: 'user');
      if (token == null || json == null) return;
      final m = jsonDecode(json) as Map<String, dynamic>;
      _instance.accessToken = token;
      _instance.user = AppUser(
        name: m['name'],
        email: m['email'],
        role: UserRole.values.byName(m['role']),
      );
    } catch (_) {}
  }

  /// With [remember] off the login lives in memory only: closing the app
  /// signs the user out.
  Future<void> saveLogin(
    String token,
    AppUser user, {
    bool remember = true,
  }) async {
    accessToken = token;
    this.user = user;
    try {
      if (!remember) {
        await _storage.deleteAll();
        return;
      }
      await _storage.write(key: 'accessToken', value: token);
      await _storage.write(
        key: 'user',
        value: jsonEncode({
          'name': user.name,
          'email': user.email,
          'role': user.role.name,
        }),
      );
    } catch (_) {}
  }

  Future<void> clear() async {
    accessToken = null;
    user = null;
    try {
      await _storage.deleteAll();
    } catch (_) {}
  }
}
