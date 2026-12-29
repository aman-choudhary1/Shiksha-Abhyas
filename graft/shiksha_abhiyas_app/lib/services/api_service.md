# shiksha_abhiyas_app/lib/services/api_service.dart

- ApiService · class · L10-L180 — class ApiService
- _instance · constant · L11-L11 — static final ApiService _instance = ApiService._();
- serverNow · method · L30-L30 — DateTime serverNow() => DateTime.now().add(_clockOffset);
- _syncClock · method · L32-L38 — void _syncClock(Response response)
- defaultHeaders · method · L41-L46 — Map<String, String> defaultHeaders()
- post · method · L49-L67 — Future<dynamic> post(
- get · method · L70-L83 — Future<dynamic> get(String endpoint, {Map<String, String>? headers}) async
- getBytes · method · L86-L97 — Future<Uint8List> getBytes(String endpoint) async
- delete · method · L100-L116 — Future<dynamic> delete(
- _handleDioError · method · L119-L147 — dynamic _handleDioError(DioException e)
- _friendly · method · L153-L175 — String _friendly(int status, Object? message)
- _log · method · L177-L179 — void _log(String text)
