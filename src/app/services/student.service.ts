
// services/student.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError,tap, timeout } from 'rxjs/operators';
import { RegistrationRequest, Student, StudentDetail, Guardian } from '../models/student.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class StudentService {

 private AdminApiUrl = environment.AdminApiUrl + '/students';
 private InstructorApiUrl = environment.InstructorApiUrl + '/students';
 private StudentApiUrl = environment.StudentApiUrl;


  constructor(private http: HttpClient) {}

  // ---------------- Headers ----------------
  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    });
  }

  // ---------------- Public ----------------
  registerStudent(data: RegistrationRequest): Observable<any> {
    console.log('📤 Sending registration request:', data);

    return this.http.post(`${this.StudentApiUrl}/register`, data, {
      // Add timeout to prevent hanging requests
      timeout: 30000 // 30 seconds timeout
    }).pipe(
      timeout(30000),
      tap(response => {
        console.log('✅ Registration response received:', response);
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('❌ Registration error details:', {
          status: error.status,
          statusText: error.statusText,
          error: error.error,
          message: error.message
        });

        // Parse error message for better user feedback
        let errorMessage = 'Registration failed. Please try again.';
        if (error.error) {
          if (typeof error.error === 'string') {
            errorMessage = error.error;
          } else if (error.error.message) {
            errorMessage = error.error.message;
          } else if (error.error.errors) {
            // Handle validation errors
            const firstError = Object.values(error.error.errors)[0];
            if (Array.isArray(firstError)) {
              errorMessage = firstError[0];
            }
          }
        }

        return throwError(() => ({
          status: error.status,
          message: errorMessage,
          details: error.error
        }));
      })
    );
  }

  checkEmailExists(email: string): Observable<{ exists: boolean }> {
    return this.http.get<{ exists: boolean }>(`${this.StudentApiUrl}/check-email/${email}`).pipe(
      catchError(err => throwError(() => err))
    );
  }

  checkUsernameExists(username: string): Observable<{ exists: boolean }> {
    return this.http.get<{ exists: boolean }>(`${this.StudentApiUrl}/check-username/${username}`).pipe(
      catchError(err => throwError(() => err))
    );
  }

  // ---------------- Authenticated ----------------
  getStudentById(id: number): Observable<Student> {
    return this.http.get<Student>(`${this.StudentApiUrl}/${id}`, { headers: this.getHeaders() }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  updateStudent(id: number, data: Partial<Student>): Observable<Student> {
    return this.http.put<Student>(`${this.AdminApiUrl}/${id}`, data, { headers: this.getHeaders() }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  getStudentDetails(studentId: number): Observable<StudentDetail[]> {
    return this.http
      .get<StudentDetail[]>(`${this.AdminApiUrl}/${studentId}/education`, { headers: this.getHeaders() })
      .pipe(catchError(err => throwError(() => err)));
  }

  getGuardian(studentId: number): Observable<Guardian> {
    return this.http
      .get<Guardian>(`${this.AdminApiUrl}/${studentId}/guardian`, { headers: this.getHeaders() })
      .pipe(catchError(err => throwError(() => err)));
  }

  // ---------------- Admin ----------------
  getStudents(search: string = ''): Observable<{ data: Student[] }> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);

    return this.http
      .get<{ data: Student[] }>(`${this.AdminApiUrl}`, { headers: this.getHeaders(), params })
      .pipe(catchError(err => throwError(() => err)));
  }

  deleteStudent(id: number): Observable<any> {
    return this.http
      .delete(`${this.AdminApiUrl}/${id}`, { headers: this.getHeaders() })
      .pipe(catchError(err => throwError(() => err)));
  }

  adminAddStudent(data: RegistrationRequest): Observable<Student> {
    return this.http
      .post<Student>(`${this.AdminApiUrl}/register`, data, { headers: this.getHeaders() })
      .pipe(catchError(err => throwError(() => err)));
  }

  getProfile(): Observable<any> {
      console.log('🔷 Service: getProfile() called');
      console.log('🔷 API URL:', `${this.StudentApiUrl}/profile`);
      console.log('🔷 Token exists:', !!localStorage.getItem('token'));

      return this.http.get(`${this.StudentApiUrl}/profile`, {
        headers: this.getHeaders()
      }).pipe(
        tap(response => {
          console.log('✅ Service: Response received:', response);
        }),
      catchError(err => {
        console.error('❌ Service: Request failed:', err);
        console.error('❌ Service: Error status:', err.status);
        console.error('❌ Service: Error body:', err.error);
        return throwError(() => err);
      })
    );
  }

  updateProfile(data: Partial<Student>): Observable<any> {
    return this.http.put(`${this.StudentApiUrl}/profile`, data, {
      headers: this.getHeaders()
    }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  //InstructorStudentList

getInstructorStudents(search: string = ''): Observable<{ data: Student[] }> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);

    return this.http
      .get<{ data: Student[] }>(`${this.InstructorApiUrl}`, { headers: this.getHeaders(), params })
      .pipe(catchError(err => throwError(() => err)));
  }

resetPassword(data: { new_password: string; confirm_password: string }): Observable<any> {
  return this.http.post(`${this.StudentApiUrl}/reset-password`, data, {
    headers: this.getHeaders()
  }).pipe(
    catchError(err => throwError(() => err))
  );
}
// Add this method to your StudentService

/**
 * Change student password while logged in
 */
changePassword(data: {
    current_password: string;
    new_password: string;
    confirm_password: string;
}): Observable<any> {
    const token = localStorage.getItem('token');

    if (!token) {
        console.error('No token found! User might not be logged in.');
        return throwError(() => new Error('No authentication token found'));
    }

    let headers = new HttpHeaders({
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    });

    // Transform to match API expectations
    const payload = {
        current_password: data.current_password,
        new_password: data.new_password,
        confirm_password: data.confirm_password
    };

    return this.http.post(`${this.StudentApiUrl}/change-password`, payload, { headers }).pipe(
        catchError(err => {
            console.error('Change Password Error:', err);
            return throwError(() => err);
        })
    );
}

}


