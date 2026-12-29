import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { CourseService } from '../../../../../services/course.service';
import { Course } from '../../../../../models/course.model';

@Component({
  selector: 'app-guardian-course-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './course-list.html',
})
export class GuardianCourseList implements OnInit, OnDestroy {
  courses: Course[] = [];
  filteredCourses: Course[] = [];
  totalItems = 0;
  searchTerm = '';
  selectedLevel = '';
  isLoading = false;
  levels: string[] = [];
  currentPage = 1;
  totalPages = 0;
  perPage = 50;

  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(
    private courseService: CourseService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadCourses();

    this.searchSubject
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.loadCourses()); // Reload with search
  }

  loadCourses(): void {
    this.isLoading = true;

    this.courseService.getGuardianCourses(this.searchTerm, this.perPage).subscribe({
      next: (res: any) => {
        let rawData: Course[] = [];
        let total = 0;

        console.log('📦 Full API Response:', res);

        // STANDARD LARAVEL PAGINATION HANDLING
        if (res && typeof res === 'object') {
          // Check if it's a pagination response with 'data' property
          if (res.data && Array.isArray(res.data)) {
            rawData = res.data;
            total = res.total || res.data.length;

            // Extract pagination meta if available
            if (res.current_page) {
              this.currentPage = res.current_page;
              this.totalPages = res.last_page || 1;
              this.perPage = res.per_page || 50;
            }
          }
          // Check if it's wrapped in another data layer
          else if (res.data && res.data.data && Array.isArray(res.data.data)) {
            rawData = res.data.data;
            total = res.data.total || res.data.data.length;

            if (res.data.current_page) {
              this.currentPage = res.data.current_page;
              this.totalPages = res.data.last_page || 1;
            }
          }
          // Direct array response
          else if (Array.isArray(res)) {
            rawData = res;
            total = res.length;
          }
        }

        console.log(`📊 Loaded ${rawData.length} courses out of ${total} total`);

        // Process courses
        this.courses = rawData.map((course: any) => ({
          ...course,
          // Ensure thumbnail path is correct
          thumbnail_image: this.getImageUrl(course.thumbnail_image),
          // Parse instructor if it's a string
          instructor: typeof course.instructor === 'string'
            ? JSON.parse(course.instructor)
            : course.instructor
        }));

        this.totalItems = total;

        // Extract unique levels
        this.levels = Array.from(
          new Set(this.courses.map((c) => c.course_level).filter((l): l is string => !!l))
        );

        this.applyFilters();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('❌ Failed to load guardian courses', err);
        console.error('Error details:', err.message, err.status);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private getImageUrl(path: string | undefined): string {
    if (!path) {
      return 'https://placehold.co/600x400?text=No+Image+Available';
    }

    // Already a full URL
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }

    // Clean path (remove leading slashes)
    const cleanPath = path.replace(/^\/+/, '');

    // Check if it's just a filename (no path)
    if (!cleanPath.includes('/')) {
      return `https://dotbitz.com/public/assets/images/courses/${cleanPath}`;
    }

    // Default: try to append to base URL
    return `https://dotbitz.com/public/assets/images/courses/${cleanPath}`;
  }

  applyFilters(): void {
    let result = [...this.courses];

    // Search is already handled by API, but we can filter locally too
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      result = result.filter(
        (c) =>
          c.course_name?.toLowerCase().includes(term) ||
          c.course_code?.toLowerCase().includes(term)
      );
    }

    if (this.selectedLevel) {
      result = result.filter((c) => c.course_level === this.selectedLevel);
    }

    this.filteredCourses = result;
  }

  onSearch(): void {
    // Use debounced search
    this.searchSubject.next(this.searchTerm);
  }

  onLevelChange(): void {
    this.applyFilters();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedLevel = '';
    this.loadCourses();
  }

  loadMore(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadCourses();
    }
  }

  trackById(index: number, item: Course): number {
    return item.id ?? index;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
