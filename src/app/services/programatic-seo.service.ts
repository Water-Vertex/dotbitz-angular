import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ProgramaticSeo {
  id?: number;
  title?: string;
  slug?: string;
  meta_title?: string;
  meta_description?: string;
  meta_keywords?: string;
  meta_tags?: string;
  page_schema?: string;
  focus_keyword?: string;
  content?: string;
  image?: string;
  image_alt?: string;
  h1_heading?: string;
  faqs?: string;
  section_content_left?: string;
  section_content_right?: string;
  image_left?: string;
  image_right?: string;
  image_left_alt?: string;
  image_right_alt?: string;
  created_at?: string;
  updated_at?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProgramaticSeoService {
  private apiUrl = `${environment.AdminApiUrl}/programatic-seo`;

  constructor(private http: HttpClient) { }

  getAll(): Observable<any> {
    return this.http.get(this.apiUrl);
  }

  getById(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/${id}`);
  }

  create(formData: FormData): Observable<any> {
    return this.http.post(`${this.apiUrl}/create`, formData);
  }

  update(id: number, formData: FormData): Observable<any> {
    // Method 1: Use POST with _method spoofing (Recommended for FormData)
    // This is the most reliable way with FormData and Laravel
    formData.append('_method', 'PUT');
    return this.http.post(`${this.apiUrl}/${id}`, formData);

    // Method 2: If you want to use PUT directly, you need to set headers
    // const headers = new HttpHeaders();
    // headers.set('Accept', 'application/json');
    // return this.http.put(`${this.apiUrl}/${id}`, formData, { headers });
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  importCsv(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('csv_file', file);
    return this.http.post(`${this.apiUrl}/import`, formData);
  }
}
