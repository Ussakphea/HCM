import 'package:flutter/material.dart';

void main() {
  runApp(const HcmApp());
}

class HcmApp extends StatelessWidget {
  const HcmApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'HCM',
      theme: ThemeData(useMaterial3: true),
      home: const Placeholder(),
    );
  }
}
