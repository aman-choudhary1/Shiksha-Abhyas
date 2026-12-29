import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../core/api_config.dart';
import '../core/route.dart';
import 'local_database.dart';

class ApiService {
  static final ApiService _instance = ApiService._();
  factory ApiService() => _instance;
  ApiService._();

  final Dio _dio = Dio(
    BaseOptions(
      baseUrl: ApiConfig.baseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 20),
    ),
  );

  /// Lets tests plug in a fake server.
  @visibleForTesting
  Dio get dio => _dio;

  /// Server time minus device time, learned from each response's Date header.
  /// Lets the exam timer follow the server even if the phone clock is off.
  Duration _clockOffset = Duration.zero;
  DateTime serverNow() => DateTime.now().add(_clockOffset);

  void _syncClock(Response response) {
    final date = response.headers.value('date');
    if (date == null) return;
    try {
      _clockOffset = HttpDate.parse(date).difference(DateTime.now());
    } catch (_) {}
  }

  /// Default headers including Authorization token
  Map<String, String> defaultHeaders() {
    return {
      "Content-Type": "application/json",
      'Authorization': 'Bearer ${LocalDatabase().accessToken}',
    };
  }

  /// Generic POST method
  Future<dynamic> post(
    String endpoint,
    Map<String, dynamic> data, {
    Map<String, String>? headers,
  }) async {
    _log('➡️ API CALLED: POST ${ApiConfig.baseUrl}$endpoint\n   body: $data');
    try {
      final response = await _dio.post(
        endpoint,
        data: data,
        options: Options(headers: headers ?? defaultHeaders()),
      );
      _syncClock(response);
      _log('✅ RESPONSE ${response.statusCode} $endpoint\n   ${response.data}');
      return response.data;
    } on DioException catch (e) {
      return _handleDioError(e);
    }
  }

  /// Generic GET method
  Future<dynamic> get(String endpoint, {Map<String, String>? headers}) async {
    _log('➡️ API CALLED: GET ${ApiConfig.baseUrl}$endpoint');
    try {
      final response = await _dio.get(
        endpoint,
        options: Options(headers: headers ?? defaultHeaders()),
      );
      _syncClock(response);
      _log('✅ RESPONSE ${response.statusCode} $endpoint\n   ${response.data}');
      return response.data;
    } on DioException catch (e) {
      return _handleDioError(e);
    }
  }

  /// Downloads a file (a PDF) as bytes. Throws when the server says no.
  Future<Uint8List> getBytes(String endpoint) async {
    _log('➡️ API CALLED: GET (file) ${ApiConfig.baseUrl}$endpoint');
    final response = await _dio.get<List<int>>(
      endpoint,
      options: Options(
        headers: defaultHeaders(),
        responseType: ResponseType.bytes,
      ),
    );
    _syncClock(response);
    return Uint8List.fromList(response.data ?? const []);
  }

  /// Generic DELETE method
  Future<dynamic> delete(
    String endpoint, {
    Map<String, String>? headers,
  }) async {
    _log('➡️ API CALLED: DELETE ${ApiConfig.baseUrl}$endpoint');
    try {
      final response = await _dio.delete(
        endpoint,
        options: Options(headers: headers ?? defaultHeaders()),
      );
      _syncClock(response);
      _log('✅ RESPONSE ${response.statusCode} $endpoint\n   ${response.data}');
      return response.data;
    } on DioException catch (e) {
      return _handleDioError(e);
    }
  }

  /// Handles Dio-specific errors
  dynamic _handleDioError(DioException e) {
    final data = e.response?.data;
    final message = data is Map ? data['message'] : null;
    _log(
      '❌ ERROR ${e.requestOptions.uri}\n'
      '   status: ${e.response?.statusCode}  type: ${e.type.name}\n'
      '   message: ${message ?? e.message ?? e.error}',
    );
    if (e.response != null) {
      switch (e.response!.statusCode) {
        case 401:
          // Wrong password on the login screen is not an expired session.
          if (e.requestOptions.path != ApiConfig.login) {
            LocalDatabase().clear();
            Routes.pushAndRemoveUntil(Routes.auth);
          }
          throw Exception(message ?? 'Unauthorized: Please sign in again');
        default:
          throw Exception(_friendly(e.response!.statusCode ?? 0, message));
      }
    } else if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout) {
      throw Exception('The server is taking too long. Please try again.');
    } else {
      throw Exception(
        "Can't reach the server. Check your internet connection and try again.",
      );
    }
  }

  /// What the user sees for a failed call. Messages a person can act on
  /// ("Wrong password", "Number already registered") come through; anything
  /// technical (missing route, server crash, stack text) becomes a calm,
  /// plain sentence.
  String _friendly(int status, Object? message) {
    final text = message is String ? message.trim() : '';
    final technical =
        text.isEmpty ||
        status >= 500 ||
        status == 404 ||
        text.contains('/api/') ||
        RegExp(
          r'route not found|cannot (get|post)|econn|sql|undefined|'
          r'exception|error:',
          caseSensitive: false,
        ).hasMatch(text);
    if (status == 429) {
      return 'Too many tries. Please wait a few minutes and try again.';
    }
    if (technical) {
      return status >= 500 || status == 404
          ? 'We could not reach the service right now. '
                'Please try again in a little while.'
          : 'Something went wrong. Please try again.';
    }
    return text;
  }

  void _log(String text) {
    if (kDebugMode) debugPrint(text);
  }
}
