import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Same API, same domain logic as Core HR and ESS — this is the only place
/// in the app that talks HTTP. Nothing else should call `http` directly.
///
/// [baseUrl] defaults to the API's local dev port. That default only reaches
/// the API from an emulator/simulator, not a physical device or the Android
/// emulator's own loopback (which needs `10.0.2.2`, not `localhost`) — pass
/// `--dart-define=API_URL=...` at build/run time for anything but the iOS
/// simulator.
class ApiException implements Exception {
  final int statusCode;
  final String message;
  ApiException(this.statusCode, this.message);

  @override
  String toString() => message;
}

class ApiClient {
  static const String baseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://localhost:3000/api/v1',
  );

  final _storage = const FlutterSecureStorage();
  static const _tokenKey = 'hcm.accessToken';

  Future<String?> getToken() => _storage.read(key: _tokenKey);
  Future<void> setToken(String token) => _storage.write(key: _tokenKey, value: token);
  Future<void> clearToken() => _storage.delete(key: _tokenKey);

  Future<T> _request<T>(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    required T Function(dynamic json) parse,
  }) async {
    final token = await getToken();
    final headers = {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    final uri = Uri.parse('$baseUrl$path');
    final response = method == 'POST'
        ? await http.post(uri, headers: headers, body: body != null ? jsonEncode(body) : null)
        : await http.get(uri, headers: headers);

    if (response.statusCode >= 400) {
      String message = 'Request failed with ${response.statusCode}';
      try {
        final decoded = jsonDecode(response.body);
        if (decoded is Map && decoded['message'] != null) {
          message = decoded['message'].toString();
        }
      } catch (_) {
        // response body wasn't JSON — keep the generic message
      }
      throw ApiException(response.statusCode, message);
    }

    if (response.body.isEmpty) return parse(null);
    return parse(jsonDecode(response.body));
  }

  Future<Map<String, dynamic>> login(String email, String password) {
    return _request<Map<String, dynamic>>(
      '/auth/login',
      method: 'POST',
      body: {'email': email, 'password': password},
      parse: (json) => json as Map<String, dynamic>,
    );
  }

  Future<Map<String, dynamic>> myProfile() {
    return _request<Map<String, dynamic>>(
      '/employees/me',
      parse: (json) => json as Map<String, dynamic>,
    );
  }
}
