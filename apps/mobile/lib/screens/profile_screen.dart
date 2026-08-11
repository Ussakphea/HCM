import 'package:flutter/material.dart';
import '../models/employee.dart';
import '../services/api_client.dart';
import 'login_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _api = ApiClient();
  Employee? _employee;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final json = await _api.myProfile();
      setState(() => _employee = Employee.fromJson(json));
    } on ApiException catch (e) {
      setState(() => _error = e.statusCode == 404
          ? "This account isn't linked to an employee profile."
          : 'Could not load your profile');
    } catch (_) {
      setState(() => _error = 'Could not reach the API');
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _signOut() async {
    await _api.clearToken();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('My Profile'),
        actions: [IconButton(onPressed: _signOut, icon: const Icon(Icons.logout))],
      ),
      body: SafeArea(
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? Center(child: Text(_error!, style: const TextStyle(color: Colors.red)))
                : _employee == null
                    ? const SizedBox.shrink()
                    : Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${_employee!.firstName} ${_employee!.lastName}',
                              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
                            ),
                            Text('Employee #${_employee!.employeeNumber} · ${_employee!.status}'),
                            const SizedBox(height: 16),
                            _field('Department', _employee!.departmentName ?? '—'),
                            _field('Position', _employee!.positionTitle ?? '—'),
                            _field('Hire date', _employee!.hireDate.substring(0, 10)),
                          ],
                        ),
                      ),
      ),
    );
  }

  Widget _field(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          SizedBox(width: 120, child: Text(label, style: TextStyle(color: Colors.grey[700]))),
          Expanded(child: Text(value)),
        ],
      ),
    );
  }
}
