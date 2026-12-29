import { Component, OnInit, HostListener, ChangeDetectorRef } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormArray,
  Validators,
  AbstractControl,
  ValidationErrors,
  ReactiveFormsModule
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

import { StudentService } from '../../../../../services/student.service';
import { CourseService } from '../../../../../services/course.service';
import { OrderService } from '../../../../../services/order.service';
import { Course } from '../../../../../models/course.model';
import { EnrollmentInput, RegistrationRequest } from '../../../../../models/student.model';
import { ToastService } from '../../../../../services/toast.service';

@Component({
  selector: 'app-student-registration',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, FormsModule],
  templateUrl: './student-registration.html',
  styleUrls: ['./student-registration.css']
})
export class StudentRegistration implements OnInit {
  registrationForm: FormGroup;

  // 6 steps:
  // 1 = Personal, 2 = Guardian, 3 = Courses, 4 = Batches, 5 = Review, 6 = Terms
  currentStep = 1;
  readonly totalSteps = 6;

  showGuardianInfo = false;
  age: number | null = null;
  isLoading = false;
  apiError: string | null = null;
  private isMobile = false;

  // Courses
  courses: Course[] = [];
  coursesLoading = false;
  courseSearch = '';

  // Batches — per course
  batchesByCourse: Record<number, any[]> = {};
  loadingBatchesByCourse: Record<number, boolean> = {};

  // Submitted state
  submittedStudent: any = null;
  submittedToken: string | null = null;

  // Error summary
  validationErrors: string[] = [];
  showErrorSummary = false;
  successMessage: string | null = null;

  // Payment method
  paymentMethod: string = 'stripe';

  private registrationTimeout: any = null;

  constructor(
    private fb: FormBuilder,
    private studentService: StudentService,
    private courseService: CourseService,
    private orderService: OrderService,
    private router: Router,
    private toastService: ToastService,
    private cdr: ChangeDetectorRef
  ) {
    this.registrationForm = this.createForm();
    this.checkDeviceType();
  }

  ngOnInit(): void {
    this.loadCourses();

    this.registrationForm.get('email')?.valueChanges.subscribe(email => {
      if (email && this.registrationForm.get('email')?.valid) {
        this.checkEmailAvailability(email);
      }
    });

    this.registrationForm.get('userName')?.valueChanges.subscribe(username => {
      if (username && this.registrationForm.get('userName')?.valid) {
        this.checkUsernameAvailability(username);
      }
    });
  }

  @HostListener('window:resize', ['$event'])
  onResize(event: Event) {
    this.checkDeviceType();
  }

  checkDeviceType(): void {
    this.isMobile = window.innerWidth <= 768;
  }

  get f() {
    return this.registrationForm.controls;
  }

  get batchesArray(): FormArray {
    return this.registrationForm.get('batches') as FormArray;
  }

  get courseIds(): number[] {
    return (this.registrationForm.get('courseIds')?.value || []) as number[];
  }

  // ========================= FORM =========================
  // ⚠️ PASSWORD & CONFIRM PASSWORD FIELDS REMOVED
  // OTP will be emailed by backend after registration.
  createForm(): FormGroup {
    return this.fb.group({
      // Step 1 — Personal
      firstName: ['', [Validators.required, Validators.maxLength(100)]],
      lastName: ['', [Validators.required, Validators.maxLength(100)]],
      userName: ['', [Validators.required, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(50)]],
      phone: ['', [Validators.required, Validators.maxLength(20)]],
      dateOfBirth: ['', Validators.required],
      gender: ['', Validators.required],
      address: ['', Validators.maxLength(255)],
      city: ['', Validators.maxLength(255)],
      state: ['', Validators.maxLength(255)],
      zipcode: ['', Validators.maxLength(255)],

      // Step 2 — Guardian
      guardianFirstName: [''],
      guardianLastName: [''],
      guardianEmail: [''],
      guardianPhone: [''],
      guardianRelationship: [''],

      // Step 6 — Terms (moved to last step; no password fields)
      terms: [false, Validators.requiredTrue],

      // Step 3 — Courses
      courseIds: this.fb.control<number[]>([]),

      // Step 4 — Batches (FormArray: one group per selected course)
      batches: this.fb.array([])
    });
  }

  // ========================= COURSES =========================
  loadCourses(): void {
    this.coursesLoading = true;
    this.courseService.getPublicCourses('', 200).subscribe({
      next: (res: any) => {
        let rawData: Course[] = [];
        if (res?.data) {
          rawData = Array.isArray(res.data.data) ? res.data.data
                  : Array.isArray(res.data) ? res.data : [];
        } else if (Array.isArray(res)) {
          rawData = res;
        }
        rawData.forEach(c => {
          if (c.thumbnail_image && !c.thumbnail_image.startsWith('http')) {
            c.thumbnail_image = `https://dotbitz.com/public/assets/images/courses/${c.thumbnail_image}`;
          } else if (!c.thumbnail_image) {
            c.thumbnail_image = 'https://placehold.co/600x400?text=No+Image';
          }
        });
        this.courses = rawData;
        this.coursesLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load courses', err);
        this.coursesLoading = false;
        this.toastService.error('Courses', 'Failed to load courses. Please refresh.');
        this.cdr.detectChanges();
      }
    });
  }

  get filteredCourses(): Course[] {
    const term = this.courseSearch.trim().toLowerCase();
    if (!term) return this.courses;
    return this.courses.filter(c =>
      (c.course_name || '').toLowerCase().includes(term) ||
      (c.course_code || '').toLowerCase().includes(term)
    );
  }

  isCourseSelected(id: number): boolean {
    return this.courseIds.includes(id);
  }

  toggleCourse(id: number): void {
    const ctrl = this.registrationForm.get('courseIds');
    const ids: number[] = [...(ctrl?.value || [])];
    const idx = ids.indexOf(id);

    if (idx > -1) {
      ids.splice(idx, 1);
      ctrl?.setValue(ids);
      this.removeBatchGroupForCourse(id);
    } else {
      ids.push(id);
      ctrl?.setValue(ids);
      this.addBatchGroupForCourse(id);
      this.loadBatchesForCourse(id);
    }
  }

  trackByCourseId(_: number, c: Course): number {
    return c.id ?? _;
  }

  // ========================= BATCHES (per course) =========================
  private addBatchGroupForCourse(courseId: number): void {
    if (this.batchesArray.controls.some(g => g.get('course_id')?.value === courseId)) return;

    const course = this.courses.find(c => c.id === courseId);
    this.batchesArray.push(this.fb.group({
      course_id: [courseId],
      course_name: [course?.course_name || ''],
      batch_id: [null, Validators.required],
      batch_name: [''],
      schedules: [[]]
    }));
  }

  private removeBatchGroupForCourse(courseId: number): void {
    const idx = this.batchesArray.controls.findIndex(g => g.get('course_id')?.value === courseId);
    if (idx > -1) this.batchesArray.removeAt(idx);
  }

  loadBatchesForCourse(courseId: number): void {
    this.loadingBatchesByCourse[courseId] = true;
    this.cdr.detectChanges();

    this.courseService.getPublicCourseBatches(courseId).subscribe({
      next: (res: any) => {
        this.batchesByCourse[courseId] = Array.isArray(res) ? res : (res?.data || []);
        this.loadingBatchesByCourse[courseId] = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load batches for course', courseId, err);
        this.batchesByCourse[courseId] = [];
        this.loadingBatchesByCourse[courseId] = false;
        this.toastService.error('Batches', 'Failed to load batches for a course.');
        this.cdr.detectChanges();
      }
    });
  }

  getBatchesFor(courseId: number): any[] {
    return this.batchesByCourse[courseId] || [];
  }

  isLoadingBatchesFor(courseId: number): boolean {
    return !!this.loadingBatchesByCourse[courseId];
  }

  onBatchSelected(group: AbstractControl, batchId: any): void {
    const courseId = group.get('course_id')?.value;
    const batch = this.getBatchesFor(courseId).find((b: any) => b.id == batchId);
    group.get('batch_id')?.setValue(batch?.id ?? null);
    group.get('batch_name')?.setValue(batch?.name ?? '');

    if (batch?.id) {
      this.courseService.getPublicBatchSchedules(batch.id).subscribe({
        next: (res: any) => {
          group.get('schedules')?.setValue(res.data || []);
          this.cdr.detectChanges();
        },
        error: () => {
          group.get('schedules')?.setValue([]);
          this.cdr.detectChanges();
        }
      });
    }
  }

  isBatchFull(group: AbstractControl): boolean {
    const courseId = group.get('course_id')?.value;
    const batchId = group.get('batch_id')?.value;
    if (!courseId || !batchId) return false;
    const batch = this.getBatchesFor(courseId).find((b: any) => b.id == batchId);
    return !!batch?.is_full;
  }

  // ========================= AGE / GUARDIAN =========================
  calculateAge(): void {
    const dob = this.registrationForm.get('dateOfBirth')?.value;
    if (dob) {
      const birthDate = new Date(dob);
      const today = new Date();
      this.age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        this.age--;
      }
      this.showGuardianInfo = this.age < 18;
      this.updateGuardianValidators();
    }
  }

  updateGuardianValidators(): void {
    const guardianControls = [
      'guardianFirstName', 'guardianLastName', 'guardianEmail',
      'guardianPhone', 'guardianRelationship'
    ];
    guardianControls.forEach(controlName => {
      const control = this.registrationForm.get(controlName);
      if (!control) return;
      if (this.showGuardianInfo) {
        if (controlName === 'guardianEmail') {
          control.setValidators([Validators.required, Validators.email]);
        } else {
          control.setValidators([Validators.required]);
        }
      } else {
        control.clearValidators();
      }
      control.updateValueAndValidity({ emitEvent: false });
    });
    this.registrationForm.updateValueAndValidity();
  }

  // ========================= VALIDATION HELPERS =========================
  hasError(controlName: string): boolean {
    const control = this.registrationForm.get(controlName);
    return control ? (control.invalid && control.touched) : false;
  }

  getErrorMessage(controlName: string): string {
    const control = this.registrationForm.get(controlName);
    if (!control || !control.errors || !control.touched) return '';
    const errors = control.errors;
    if (errors['required']) return 'This field is required';
    if (errors['email']) return 'Please enter a valid email address';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} characters required`;
    if (errors['maxlength']) return `Maximum ${errors['maxlength'].requiredLength} characters allowed`;
    if (errors['emailExists']) return 'This email is already registered';
    if (errors['usernameExists']) return 'This username is already taken';
    return 'Invalid input';
  }

  // Updated step numbers for the new flow:
  // 1 = Personal, 2 = Guardian, 3 = Courses, 4 = Batches, 5 = Review, 6 = Terms
  getStepErrors(step: number): string[] {
    const errors: string[] = [];

    if (step === 1) {
      ['firstName', 'lastName', 'userName', 'email', 'phone', 'dateOfBirth', 'gender'].forEach(field => {
        const control = this.registrationForm.get(field);
        if (control && control.invalid && control.touched) {
          const msg = this.getErrorMessage(field);
          if (msg) errors.push(`${this.pretty(field)}: ${msg}`);
        }
      });
    }

    if (step === 2 && this.showGuardianInfo) {
      ['guardianFirstName', 'guardianLastName', 'guardianEmail', 'guardianPhone', 'guardianRelationship'].forEach(field => {
        const control = this.registrationForm.get(field);
        if (control && control.invalid && control.touched) {
          const msg = this.getErrorMessage(field);
          if (msg) errors.push(`${this.pretty(field)}: ${msg}`);
        }
      });
    }

    if (step === 3) {
      if (this.courseIds.length === 0) {
        errors.push('Please select at least one course');
      }
    }

    if (step === 4) {
      this.batchesArray.controls.forEach((g, i) => {
        const courseName = g.get('course_name')?.value || `Course ${i + 1}`;
        if (!g.get('batch_id')?.value) {
          errors.push(`${courseName}: Please select a batch`);
        } else if (this.isBatchFull(g)) {
          errors.push(`${courseName}: Selected batch is full`);
        }
      });
    }

    // Step 5 = Review — nothing to validate here (review only)
    // Step 6 = Terms — validate the terms checkbox
    if (step === 6) {
      const terms = this.registrationForm.get('terms');
      if (terms && terms.invalid && terms.touched) {
        errors.push('You must agree to the Terms & Conditions to continue');
      }
    }

    return errors;
  }

  private pretty(key: string): string {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  // Updated for new flow
  isStepValid(step: number): boolean {
    if (step === 1) {
      return ['firstName', 'lastName', 'userName', 'email', 'phone', 'dateOfBirth', 'gender']
        .every(c => this.registrationForm.get(c)?.valid);
    }
    if (step === 2) {
      if (!this.showGuardianInfo) return true;
      return ['guardianFirstName', 'guardianLastName', 'guardianEmail', 'guardianPhone', 'guardianRelationship']
        .every(c => this.registrationForm.get(c)?.valid);
    }
    if (step === 3) {
      return this.courseIds.length > 0;
    }
    if (step === 4) {
      return this.batchesArray.controls.every(g => {
        const hasBatch = !!g.get('batch_id')?.value;
        return hasBatch && !this.isBatchFull(g);
      });
    }
    if (step === 5) {
      return true; // review only
    }
    if (step === 6) {
      return this.registrationForm.get('terms')?.value === true;
    }
    return true;
  }

  markStepFieldsAsTouched(step: number): void {
    if (step === 1) {
      ['firstName', 'lastName', 'userName', 'email', 'phone', 'dateOfBirth', 'gender']
        .forEach(f => this.registrationForm.get(f)?.markAsTouched());
    }
    if (step === 2 && this.showGuardianInfo) {
      ['guardianFirstName', 'guardianLastName', 'guardianEmail', 'guardianPhone', 'guardianRelationship']
        .forEach(f => this.registrationForm.get(f)?.markAsTouched());
    }
    if (step === 4) {
      this.batchesArray.controls.forEach(g => {
        g.get('batch_id')?.markAsTouched();
      });
    }
    if (step === 6) {
      this.registrationForm.get('terms')?.markAsTouched();
    }
  }

  // ========================= STEP NAVIGATION =========================
  previousStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.showErrorSummary = false;
      this.validationErrors = [];
    }
  }

  nextStep(): void {
    if (this.currentStep >= this.totalSteps) return;

    this.markStepFieldsAsTouched(this.currentStep);

    if (this.isStepValid(this.currentStep)) {
      this.currentStep++;
      this.showErrorSummary = false;
      this.validationErrors = [];
      this.cdr.detectChanges();
    } else {
      const errors = this.getStepErrors(this.currentStep);
      if (errors.length) {
        this.validationErrors = errors;
        this.showErrorSummary = true;
        this.toastService.error('Validation Error', errors[0]);
        setTimeout(() => { this.showErrorSummary = false; }, 10000);
      } else {
        this.toastService.error('Validation Error', 'Please fix the errors before proceeding');
      }
    }
  }

  // ========================= SUBMIT =========================
  submitAll(): void {
    if (this.registrationTimeout) {
      clearTimeout(this.registrationTimeout);
      this.registrationTimeout = null;
    }

    // Touch all steps to reveal any errors
    this.markStepFieldsAsTouched(1);
    this.markStepFieldsAsTouched(2);
    this.markStepFieldsAsTouched(4);
    this.markStepFieldsAsTouched(6);

    const errors = [
      ...this.getStepErrors(1),
      ...this.getStepErrors(2),
      ...this.getStepErrors(3),
      ...this.getStepErrors(4),
      ...this.getStepErrors(6)
    ];

    if (this.registrationForm.invalid || errors.length > 0) {
      this.validationErrors = errors;
      this.showErrorSummary = true;
      this.toastService.error('Validation Error', errors[0] || 'Please fix all errors');
      setTimeout(() => { this.showErrorSummary = false; }, 10000);
      return;
    }

    // Build enrollments
    const enrollments: EnrollmentInput[] = this.batchesArray.controls.map(g => ({
      course_id: Number(g.get('course_id')?.value),
      batch_id:  Number(g.get('batch_id')?.value),
    }));

    if (enrollments.length === 0) {
      this.toastService.error('Courses', 'Please select at least one course.');
      this.currentStep = 3;
      return;
    }

    // ⚠️ PASSWORD REMOVED FROM PAYLOAD — backend generates OTP and emails it
    const registrationPayload: RegistrationRequest = {
      student: {
        first_name: this.registrationForm.value.firstName,
        last_name: this.registrationForm.value.lastName,
        user_name: this.registrationForm.value.userName,
        email: this.registrationForm.value.email,
        phone: this.registrationForm.value.phone,
        date_of_birth: this.registrationForm.value.dateOfBirth,
        gender: this.registrationForm.value.gender,
        address: this.registrationForm.value.address,
        state: this.registrationForm.value.state,
        city: this.registrationForm.value.city,
        zipcode: this.registrationForm.value.zipcode
        // ❌ password field removed — OTP will be sent by backend
      } as any,
      student_details: [],
      guardian: this.showGuardianInfo ? {
        first_name: this.registrationForm.value.guardianFirstName,
        last_name: this.registrationForm.value.guardianLastName,
        email: this.registrationForm.value.guardianEmail,
        phone: this.registrationForm.value.guardianPhone,
        relationship: this.registrationForm.value.guardianRelationship
      } : undefined,
      enrollments,
    };

    console.log('📤 Registration payload:', registrationPayload);

    this.isLoading = true;
    this.cdr.detectChanges();

    this.registrationTimeout = setTimeout(() => {
      if (this.isLoading) {
        this.isLoading = false;
        this.cdr.detectChanges();
        this.toastService.error('Timeout', 'Submission taking too long.');
        this.showErrorSummary = true;
        this.validationErrors = ['Connection timeout. Please check your internet connection.'];
      }
    }, 45000);

    // 1) Register student (+ guardian + enrollments) — ONE call
    this.studentService.registerStudent(registrationPayload).pipe(
      catchError(err => {
        this.handleApiError(err, 'Registration');
        return throwError(() => err);
      }),

      switchMap((res: any) => {
        const token = res?.data?.token;
        const student = res?.data?.student;

        if (!token || !student?.id) {
          this.handleApiError({ message: 'Registration did not return a token/student' }, 'Registration');
          return throwError(() => new Error('Missing token/student in register response'));
        }

        this.submittedToken = token;
        this.submittedStudent = student;
        localStorage.setItem('token', token);
        localStorage.setItem('student_token', token);
        localStorage.setItem('student', JSON.stringify(student));

        const orderItems = enrollments.map(e => {
          const courseId = Number(e.course_id);
          const course = this.courses.find(c => Number(c.id) === courseId);
          const fee = parseFloat(String(course?.discounted_fee || course?.course_fee || 0));

          return {
            course_id: courseId,
            batch_id:  Number(e.batch_id),
            sub_amount: fee,
            total_amount: fee,
            discount: 0,
          };
        });

        const grandTotal = orderItems.reduce((s, i) => s + i.total_amount, 0);

        const orderPayload: any = {
          items: orderItems,
          sub_amount: grandTotal,
          total_amount: grandTotal,
          discount: 0,
          coupon_code: null,
          note: null,
          payment_method: this.paymentMethod,
          is_financed: false,
          is_monthly_payment: false,
        };

        if (this.paymentMethod === 'stripe') {
          orderPayload.success_url = `${window.location.origin}/student/payment/confirmation`;
          orderPayload.cancel_url  = `${window.location.origin}/student/payment/cancellation`;
        }

        console.log('📤 Multi-order payload:', orderPayload);

        return this.orderService.placeMultiOrder(orderPayload).pipe(
          catchError(err => {
            console.error('Multi-order create failed', err);
            return of({ success: false, error: err });
          })
        );
      })
    ).subscribe({
      next: (orderResult: any) => {
        this.isLoading = false;
        this.cdr.detectChanges();

        if (orderResult?.success && orderResult?.data?.checkout_url) {
          this.successMessage = 'Order created. One-time password has been emailed. Redirecting to payment...';
          this.toastService.success('Checkout', 'Redirecting to secure payment...');
          setTimeout(() => {
            window.location.href = orderResult.data.checkout_url;
          }, 1200);
        } else if (orderResult?.success) {
          this.successMessage = 'Enrollment created successfully! One-time password has been emailed to your inbox.';
          this.toastService.success('Success', 'Your enrollments are pending.');
          setTimeout(() => this.router.navigate(['/student/dashboard']), 1500);
        } else {
          this.apiError = 'Enrollment could not be completed.';
          this.validationErrors = [orderResult?.error?.message || 'Order creation failed.'];
          this.showErrorSummary = true;
          this.toastService.error('Failed', 'Could not complete enrollment.');
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        if (this.registrationTimeout) {
          clearTimeout(this.registrationTimeout);
          this.registrationTimeout = null;
        }
        this.isLoading = false;
        this.handleApiError(err, 'Submission');
        this.cdr.detectChanges();
      }
    });
  }

  private handleApiError(error: any, context = 'Request'): void {
    console.error(`[${context}] error:`, error);

    if (error?.status === 0 || error?.message?.includes?.('timeout')) {
      this.apiError = 'Request timed out. Please check your connection.';
      this.validationErrors = ['Connection timeout.'];
      this.showErrorSummary = true;
      this.toastService.error('Connection Error', 'Request timed out.');
      return;
    }

    let message = error?.details?.message || error?.error?.message || error?.message || `${context} failed.`;
    let details: string[] = [];

    if (Array.isArray(error?.details?.errors)) {
      details = error.details.errors.map((m: string) =>
        m.replace(/\s*>\s*/g, ' ➔ ').replace(/\b\d+\b/g, (n) => `Row ${+n + 1}`)
      );
    }
    if (!details.length) details = [message];

    this.apiError = message;
    this.validationErrors = details;
    this.showErrorSummary = true;
    this.toastService.error(`${context} Failed`, details[0]);
  }

  // ========================= MISC =========================
  checkEmailAvailability(email: string): void {
    this.studentService.checkEmailExists(email).subscribe({
      next: (r) => { if (r.exists) this.registrationForm.get('email')?.setErrors({ emailExists: true }); },
      error: (e) => console.error('email check', e)
    });
  }

  checkUsernameAvailability(username: string): void {
    this.studentService.checkUsernameExists(username).subscribe({
      next: (r) => { if (r.exists) this.registrationForm.get('userName')?.setErrors({ usernameExists: true }); },
      error: (e) => console.error('username check', e)
    });
  }

  onInputClick(e: Event) { e.stopPropagation(); }
  onInputTouch(e: TouchEvent) { e.stopPropagation(); }

  formatBatchDateRange(batch: any): string {
    if (!batch?.start_date || !batch?.end_date) return 'Date TBD';
    const s = new Date(batch.start_date);
    const e = new Date(batch.end_date);
    const sm = s.toLocaleString('default', { month: 'short' });
    const em = e.toLocaleString('default', { month: 'short' });
    return `${sm} ${s.getDate()} - ${em} ${e.getDate()}, ${e.getFullYear()}`;
  }

  formatTime(t: string): string {
    if (!t) return 'TBD';
    const [h, m] = t.split(':');
    let hour = parseInt(h, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12 || 12;
    return `${hour}:${m} ${ampm}`;
  }

  getSelectedCourseSummary(): { name: string; batch: string; fee: number }[] {
    return this.batchesArray.controls.map(g => {
      const courseId = Number(g.get('course_id')?.value);
      const batchId  = Number(g.get('batch_id')?.value);

      const course = this.courses.find(c => Number(c.id) === courseId);
      const batch  = this.getBatchesFor(courseId).find((b: any) => Number(b.id) === batchId);

      return {
        name: g.get('course_name')?.value || course?.course_name || '',
        batch: batch?.name || '',
        fee: parseFloat(String(course?.discounted_fee || course?.course_fee || 0))
      };
    });
  }

  get totalAmount(): number {
    return this.getSelectedCourseSummary().reduce((sum, c) => sum + c.fee, 0);
  }
}
