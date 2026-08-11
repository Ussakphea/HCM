import 'package:flutter/material.dart';
import 'screens/login_screen.dart';
import 'screens/profile_screen.dart';
import 'services/api_client.dart';

void main() {
  runApp(const HcmApp());
}

class HcmApp extends StatelessWidget {
  const HcmApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'HCM',
      theme: ThemeData(useMaterial3: true, colorSchemeSeed: const Color(0xFF2F6F6B)),
      home: const _StartupGate(),
    );
  }
}

/// Decides whether to land on the login screen or the profile screen based
/// on whether a token is already in secure storage — this is the mobile
/// equivalent of Core HR/ESS's `useAuthGuard` hook.
class _StartupGate extends StatelessWidget {
  const _StartupGate();

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<String?>(
      future: ApiClient().getToken(),
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Scaffold(body: Center(child: CircularProgressIndicator()));
        }
        return snapshot.data != null ? const ProfileScreen() : const LoginScreen();
      },
    );
  }
}
