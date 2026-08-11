/// Mirrors the `MyEmployee` shape returned by GET /employees/me — see
/// apps/ess/src/lib/api.ts for the same contract on the web side.
class Employee {
  final String id;
  final String employeeNumber;
  final String firstName;
  final String lastName;
  final String status;
  final String hireDate;
  final String? departmentName;
  final String? positionTitle;

  Employee({
    required this.id,
    required this.employeeNumber,
    required this.firstName,
    required this.lastName,
    required this.status,
    required this.hireDate,
    this.departmentName,
    this.positionTitle,
  });

  factory Employee.fromJson(Map<String, dynamic> json) {
    return Employee(
      id: json['id'] as String,
      employeeNumber: json['employeeNumber'] as String,
      firstName: json['firstName'] as String,
      lastName: json['lastName'] as String,
      status: json['status'] as String,
      hireDate: json['hireDate'] as String,
      departmentName: (json['orgUnit'] as Map<String, dynamic>?)?['name'] as String?,
      positionTitle: (json['position'] as Map<String, dynamic>?)?['title'] as String?,
    );
  }
}
