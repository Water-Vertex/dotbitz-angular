import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';

import {
  InstructorPayload,
  InstructorApiResponse,
  Instructor
} from '../models/instructor.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class InstructorService {

  private apiUrl = environment.AdminApiUrl + '/instructors';
  private InstructorApiUrl = environment.InstructorApiUrl;
  // private apiUrl = 'http://localhost:8000/api/instructors';


  constructor(private http: HttpClient) {}

  /* =========================
     Headers
     ========================= */
  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');

    let headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  /* =========================
   Get All Instructors (with optional search)
   ========================= */
getInstructors(search: string = ''): Observable<any> {
  let url = this.apiUrl;

  if (search) {
    url += `?search=${encodeURIComponent(search)}`; // Pass search term to API
  }

  return this.http.get<any>(url, { headers: this.getHeaders() }).pipe(
    catchError(error => {
      console.error('Error fetching instructors:', error);
      return throwError(() => error);
    })
  );
}


  /* =========================
     Get Single Instructor
     (with details)
     ========================= */
  getInstructor(id: number): Observable<InstructorApiResponse> {
    console.log(`Fetching instructor ${id}`);

    return this.http.get<any>(`${this.apiUrl}/${id}`, {
      headers: this.getHeaders()
    }).pipe(
      map(response => {
        console.log('Raw instructor response:', response);

        // Handle different API formats
        if (response.success !== undefined) {
          return response;
        } else if (response.id) {
          return {
            success: true,
            data: response,
            message: 'Instructor retrieved successfully'
          };
        } else if (response.data) {
          return { success: true, ...response };
        } else {
          throw new Error('Invalid instructor response structure');
        }
      }),
      catchError(error => {
        console.error(`Error fetching instructor ${id}:`, error);
        return throwError(() => error);
      })
    );
  }

  /* =========================
     Create Instructor
     (Instructor + Details)
     ========================= */
  createInstructor(payload: InstructorPayload): Observable<any> {
    console.log('Creating instructor:', payload);

    return this.http.post<any>(this.apiUrl, payload, {
      headers: this.getHeaders()
    }).pipe(
      catchError(error => {
        console.error('Error creating instructor:', error);
        return throwError(() => error);
      })
    );
  }

  /* =========================
     Update Instructor
     (Instructor + Details)
     ========================= */
  updateInstructor(id: number, payload: InstructorPayload): Observable<any> {
    console.log(`Updating instructor ${id}:`, payload);

    return this.http.put<any>(`${this.apiUrl}/${id}`, payload, {
      headers: this.getHeaders()
    }).pipe(
      catchError(error => {
        console.error(`Error updating instructor ${id}:`, error);
        return throwError(() => error);
      })
    );
  }

  /* =========================
     Delete Instructor
     ========================= */
  deleteInstructor(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`, {
      headers: this.getHeaders()
    }).pipe(
      catchError(error => {
        console.error(`Error deleting instructor ${id}:`, error);
        return throwError(() => error);
      })
    );
  }

   getProfile(): Observable<any> {
        console.log('🔷 Service: getProfile() called');
        console.log('🔷 API URL:', `${this.InstructorApiUrl}/profile`);
        console.log('🔷 Token exists:', !!localStorage.getItem('token'));

        return this.http.get(`${this.InstructorApiUrl}/profile`, {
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

    updateProfile(data: Partial<Instructor>): Observable<any> {
      return this.http.put(`${this.InstructorApiUrl}/profile`, data, {
        headers: this.getHeaders()
      }).pipe(
        catchError(err => throwError(() => err))
      );
    }

    resetPassword(data: any): Observable<any> {
  return this.http.put(`${this.InstructorApiUrl}/reset-password`, data, {
    headers: this.getHeaders()
  }).pipe(
    catchError(err => throwError(() => err))
  );
}

// Add this method to your InstructorService

/**
 * Change instructor password while logged in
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

    return this.http.post(`${this.InstructorApiUrl}/change-password`, payload, { headers }).pipe(
        catchError(err => {
            console.error('Change Password Error:', err);
            return throwError(() => err);
        })
    );
}


}
