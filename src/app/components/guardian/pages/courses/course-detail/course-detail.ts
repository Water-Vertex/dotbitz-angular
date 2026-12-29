import { Component, OnInit, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CourseService } from '../../../../../services/course.service';
import { ToastService } from '../../../../../services/toast.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-guardian-course-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './course-detail.html',
})
export class GuardianCourseDetail implements OnInit, OnDestroy {

  course: any = null;
  id!: string;
  loading = false;

  // Students
  students: any[] = [];
  selectedStudentId: string | null = null;
  selectedStudentName: string = '';
  selectedStudent: any = null;
  loadingStudents = false;
  showStudentSelector = false;

  // Eligibility
  eligibilityChecked = false;
  isEligibleForEnrollment = false;
  showParentMessage = false;
  enrollmentMessage = '';
  studentAge: number | null = null;
  alreadyEnrolled: boolean = false;
  assessmentCompleted: boolean = false;
  isExempted: boolean = false;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private courseService: CourseService,
    private toastService: ToastService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    // First load course details, then fetch students
    this.route.paramMap.subscribe((params) => {
      const newId = params.get('id');
      if (newId) {
        this.id = newId;
        this.getCourseDetail();
      }
    });
  }

  // ✅ Get Course Detail first
  getCourseDetail(): void {
    this.loading = true;
    this.course = null;
    this.eligibilityChecked = false;

    this.courseService.getGuardianCourseDetail(+this.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.course = res.data || res;
          this.loading = false;

          // After course loads, fetch students
          this.fetchStudents();

          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Course detail error:', err);
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  // ✅ Fetch Guardian Students
  fetchStudents(): void {
    this.loadingStudents = true;

    this.courseService.getGuardianStudents()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          console.log('📦 Full students response:', res); // Debug log

          // Parse response
          let studentsData = [];

          if (res?.students) {
            studentsData = res.students;
          } else if (res?.data?.students) {
            studentsData = res.data.students;
          } else if (Array.isArray(res?.data)) {
            studentsData = res.data;
          } else if (Array.isArray(res)) {
            studentsData = res;
          } else if (res?.data && Array.isArray(res.data)) {
            studentsData = res.data;
          } else {
            // Try to find any array in the response
            for (const key in res) {
              if (Array.isArray(res[key]) && res[key].length > 0) {
                studentsData = res[key];
                break;
              }
            }
          }

          console.log('📦 Parsed students data:', studentsData);
          this.students = studentsData || [];

          this.loadingStudents = false;

          // ✅ Handle dropdown / auto-select
          if (this.students.length > 1) {
            this.showStudentSelector = true;
            this.selectedStudentId = null;
            this.selectedStudentName = '';
            this.selectedStudent = null;
            this.resetEligibility();
          } else if (this.students.length === 1) {
            // Auto-select only when there's exactly one student
            this.autoSelectStudent(this.students[0]);
          } else {
            // No students found
            this.showStudentSelector = false;
            this.toastService.info('Info', 'No students found. Please add a student first.');
          }

          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error fetching students:', err);
          this.loadingStudents = false;
          this.toastService.error('Error', 'Failed to load students');
          this.cdr.detectChanges();
        },
      });
  }

  // ✅ Auto select student (when only one)
  autoSelectStudent(student: any): void {
    console.log('🤖 Auto-selecting student:', student);

    if (!student) {
      console.error('❌ No student provided for auto-select');
      return;
    }

    this.selectedStudentId = student.id;
    this.selectedStudent = student;
    this.selectedStudentName = `${student.first_name} ${student.last_name}`;
    this.showStudentSelector = false;

    console.log('✅ Auto-selected student:', this.selectedStudentName);

    if (this.course && this.course.status === 'active') {
      this.checkEnrollmentEligibility();
    }
  }

  // ✅ On dropdown change (multiple students)
 onStudentSelect(studentIdValue: string): void {
  console.log('🔄 Student selected:', studentIdValue);

  // Keep as string, don't convert to number
  const studentId = studentIdValue || null;

  this.selectedStudentId = studentId; // Store as string

  if (!studentId) {
    this.selectedStudentName = '';
    this.selectedStudent = null;
    this.resetEligibility();
    this.cdr.detectChanges();
    return;
  }

  // Find the student - compare as strings
  const student = this.students.find(s => String(s.id) === String(studentId));
  console.log('🎯 Found student:', student);

  if (student) {
    this.selectedStudent = student;
    this.selectedStudentName = `${student.first_name} ${student.last_name}`;
    console.log('✅ Selected student set:', this.selectedStudentName);
  } else {
    console.error('❌ Student not found with ID:', studentId);
    console.log('Available students:', this.students);
    this.selectedStudent = null;
    this.selectedStudentName = '';
    this.toastService.error('Error', 'Student not found. Please try again.');
    this.cdr.detectChanges();
    return;
  }

  this.resetEligibility();

  if (this.course && this.course.status === 'active') {
    this.checkEnrollmentEligibility();
  }

  this.cdr.detectChanges();
}

  // ✅ Reset eligibility flags
  resetEligibility(): void {
    this.eligibilityChecked = false;
    this.isEligibleForEnrollment = false;
    this.alreadyEnrolled = false;
    this.showParentMessage = false;
    this.enrollmentMessage = '';
    this.assessmentCompleted = false;
    this.isExempted = false;
    this.studentAge = null;
  }

  // ✅ Calculate Age
  calculateAge(dob: string): number {
    if (!dob) return 0;

    const birthDate = new Date(dob);
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();

    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age;
  }

  // ✅ Check Enrollment Eligibility (Main Logic)
 checkEnrollmentEligibility(): void {
  console.log('🔍 Checking eligibility for:', {
    selectedStudent: this.selectedStudent,
    selectedStudentId: this.selectedStudentId,
    selectedStudentName: this.selectedStudentName,
    courseId: this.id
  });

  if (!this.selectedStudent) {
    console.error('❌ No student selected!');
    this.showParentMessage = true;
    this.enrollmentMessage = 'Please select a student first.';
    this.eligibilityChecked = true;
    this.cdr.detectChanges();
    return;
  }

  if (!this.selectedStudentId) {
    console.error('❌ No student ID!');
    this.showParentMessage = true;
    this.enrollmentMessage = 'Invalid student selection. Please try again.';
    this.eligibilityChecked = true;
    this.cdr.detectChanges();
    return;
  }

  if (!this.id) {
    console.error('❌ No course ID!');
    this.showParentMessage = true;
    this.enrollmentMessage = 'Invalid course. Please refresh and try again.';
    this.eligibilityChecked = true;
    this.cdr.detectChanges();
    return;
  }

  // Convert studentId to number for API call
  const studentIdNumber = Number(this.selectedStudentId);
  if (isNaN(studentIdNumber) || studentIdNumber <= 0) {
    console.error('❌ Invalid student ID number:', this.selectedStudentId);
    this.showParentMessage = true;
    this.enrollmentMessage = 'Invalid student ID. Please try again.';
    this.eligibilityChecked = true;
    this.cdr.detectChanges();
    return;
  }

  this.studentAge = this.calculateAge(this.selectedStudent.date_of_birth);
  console.log('📅 Student age:', this.studentAge);

  // First check if student is already enrolled
  this.courseService.checkGuardianStudentAssessmentCompleted(
    studentIdNumber,
    +this.id
  ).pipe(takeUntil(this.destroy$))
  .subscribe({
    next: (res: any) => {
      console.log('✅ Assessment Check Response for student:', this.selectedStudentName, res);

      // Check if already enrolled (in 200 response)
      if (res.already_enrolled) {
        this.alreadyEnrolled = true;
        this.isEligibleForEnrollment = false;
        this.showParentMessage = true;
        this.enrollmentMessage = `${this.selectedStudentName} is already enrolled in this course.`;
        this.eligibilityChecked = true;
        this.cdr.detectChanges();
        return;
      }

      this.alreadyEnrolled = false;

      // Check if assessment is completed
      if (res.completed || res.exempted) {
        this.assessmentCompleted = true;
        this.isEligibleForEnrollment = true;
        this.showParentMessage = false;
        this.enrollmentMessage = '';
      } else {
        this.assessmentCompleted = false;
        this.isEligibleForEnrollment = false;
        this.showParentMessage = true;

        // Custom message based on age
        if (this.studentAge !== null && this.studentAge < 18) {
          this.enrollmentMessage = `${this.selectedStudentName} needs to complete the assessment first. As a guardian, you can help them book an assessment.`;
        } else {
          this.enrollmentMessage = `${this.selectedStudentName} needs to complete the assessment before enrolling in this course.`;
        }
      }

      this.eligibilityChecked = true;
      this.cdr.detectChanges();
    },
    error: (err) => {
      console.error('❌ Assessment check error:', err);
      console.error('Error status:', err.status);
      console.error('Error message:', err.message);
      console.error('Error response:', err.error);

      // ✅ FIX: Handle 409 status (Already Enrolled)
      if (err.status === 409 && err.error) {
        const errorData = err.error;
        console.log('📦 Error data:', errorData);

        // ✅ Check for already_enrolled in error response
        if (errorData.already_enrolled === true) {
          this.alreadyEnrolled = true;
          this.isEligibleForEnrollment = false;
          this.showParentMessage = true;
          this.enrollmentMessage = `${this.selectedStudentName} is already enrolled in this course.`;
          this.eligibilityChecked = true;
          this.cdr.detectChanges();
          return;
        }

        // Handle other 409 errors
        this.alreadyEnrolled = false;
        this.isEligibleForEnrollment = false;
        this.showParentMessage = true;
        this.enrollmentMessage = errorData.message || 'Unable to process enrollment. Please try again.';
        this.eligibilityChecked = true;
        this.cdr.detectChanges();
        this.toastService.error('Error', this.enrollmentMessage);
        return;
      }

      // Handle 401 (Unauthorized)
      if (err.status === 401) {
        this.isEligibleForEnrollment = false;
        this.showParentMessage = true;
        this.enrollmentMessage = 'Session expired. Please login again.';
        this.eligibilityChecked = true;
        this.cdr.detectChanges();
        this.toastService.error('Session Expired', 'Please login again to continue.');
        return;
      }

      // Handle 404 (Not Found)
      if (err.status === 404) {
        this.isEligibleForEnrollment = false;
        this.showParentMessage = true;
        this.enrollmentMessage = 'Course or student not found. Please refresh and try again.';
        this.eligibilityChecked = true;
        this.cdr.detectChanges();
        this.toastService.error('Not Found', 'Course or student not found.');
        return;
      }

      // Handle network errors
      if (err.status === 0) {
        this.isEligibleForEnrollment = false;
        this.showParentMessage = true;
        this.enrollmentMessage = 'Network error. Please check your internet connection.';
        this.eligibilityChecked = true;
        this.cdr.detectChanges();
        this.toastService.error('Network Error', 'Please check your internet connection.');
        return;
      }

      // For other errors
      const errorMessage = err.error?.message || err.message || 'Unable to verify eligibility. Please try again.';
      this.isEligibleForEnrollment = false;
      this.showParentMessage = true;
      this.enrollmentMessage = errorMessage;
      this.eligibilityChecked = true;
      this.cdr.detectChanges();
      this.toastService.error('Error', errorMessage);
    }
  });
}

  // ✅ Get Benefits as Array
  getBenefits(): string[] {
    if (!this.course?.benefits) return [];
    if (typeof this.course.benefits === 'string') {
      return this.course.benefits.split(',').map((b: string) => b.trim());
    }
    return this.course.benefits || [];
  }

  // ✅ Get Image URL
  getImageUrl(path: string): string {
    if (!path) return 'https://placehold.co/600x400?text=No+Image';
    if (path.startsWith('http')) return path;
    return `https://dotbitz.com/public/assets/images/courses/${path}`;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
