import {
  Component,
  signal,
  computed,
  ElementRef,
  ViewChild,
  OnInit,
  OnDestroy,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface DriveRow {
  Enclosure: string;
  'Slot Number': string;
  'Bus Protocol': string;
  'Media Type': string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements OnInit, OnDestroy {
  @ViewChild('searchInputEl') searchInputEl!: ElementRef<HTMLInputElement>;
  @ViewChild('searchBoxEl') searchBoxEl!: ElementRef<HTMLDivElement>;
  valueDropdownOffset = signal(0);

  data: DriveRow[] = [
    {
      Enclosure: 'A',
      'Slot Number': '1',
      'Bus Protocol': 'SAS',
      'Media Type': 'SSD',
    },
    {
      Enclosure: 'A',
      'Slot Number': '2',
      'Bus Protocol': 'SATA',
      'Media Type': 'HDD',
    },
    {
      Enclosure: 'B',
      'Slot Number': '3',
      'Bus Protocol': 'SAS',
      'Media Type': 'HDD',
    },
    {
      Enclosure: 'C',
      'Slot Number': '4',
      'Bus Protocol': 'SATA',
      'Media Type': 'SSD',
    },
  ];

  columns = Object.keys(this.data[0]) as (keyof DriveRow)[];

  activeFilters = signal<Record<string, string>>({});
  selectedColumn = signal<keyof DriveRow | null>(null);
  showColumnDropdown = signal(false);
  showValueDropdown = signal(false);
  searchInput = signal('');

  // ----- Filtered Table -----
  filteredData = computed(() =>
    this.data.filter((row) =>
      Object.entries(this.activeFilters()).every(
        ([col, val]) => row[col as keyof DriveRow] === val
      )
    )
  );

  // ----- Column Filtering -----
  filteredColumns = computed(() => {
    const typed = this.searchInput();
    return this.availableColumns().filter((col) =>
      col.toLowerCase().includes(typed.toLowerCase())
    );
  });

  availableColumns = computed(() =>
    this.columns.filter((col) => !(col in this.activeFilters()))
  );

  // ----- Value Filtering -----
  possibleValues = computed(() => {
    const col = this.selectedColumn();
    if (!col) return [];
    const allValues = Array.from(new Set(this.data.map((d) => d[col])));
    const typed = this.searchInput().split(':')[1]?.trim() || '';
    if (!typed) return allValues; // Show all on focus / empty input
    return allValues.filter((v) =>
      v.toLowerCase().includes(typed.toLowerCase())
    );
  });

  private clickListener = (event: MouseEvent) => {
    if (!this.searchBoxEl?.nativeElement.contains(event.target as Node)) {
      this.showColumnDropdown.set(false);
      this.showValueDropdown.set(false);
    }
  };

  constructor(private sanitizer: DomSanitizer) {}

  ngOnInit() {
    document.addEventListener('click', this.clickListener);
  }

  ngOnDestroy() {
    document.removeEventListener('click', this.clickListener);
  }

  // ----- EVENTS -----
  onFocusSearch() {
    if (!this.selectedColumn()) {
      this.showColumnDropdown.set(true); // Show all columns
      this.showValueDropdown.set(false);
    } else {
      this.showValueDropdown.set(true); // Show all values for selected column
    }
  }

  onSearchInput(value: string) {
    this.searchInput.set(value);

    const col = this.selectedColumn();
    if (!col) {
      this.showColumnDropdown.set(true);
    } else {
      this.showValueDropdown.set(true);
    }
  }

  selectColumn(col: keyof DriveRow) {
    this.selectedColumn.set(col);
    this.showColumnDropdown.set(false);
    this.showValueDropdown.set(true);
    this.searchInput.set(`${col}: `);

    // Place cursor after colon
    setTimeout(() => {
      const inputEl = this.searchInputEl.nativeElement;
      inputEl.focus();
      inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length);

      // Measure text width for dropdown alignment
      const span = document.createElement('span');
      span.style.visibility = 'hidden';
      span.style.position = 'absolute';
      span.style.whiteSpace = 'pre';
      span.style.font = getComputedStyle(inputEl).font;
      span.innerText = `${col}: `;
      document.body.appendChild(span);
      this.valueDropdownOffset.set(span.offsetWidth);
      document.body.removeChild(span);
    });
  }

  selectValue(val: string) {
    const col = this.selectedColumn();
    if (!col) return;

    this.activeFilters.update((f) => ({ ...f, [col]: val }));
    this.selectedColumn.set(null);
    this.searchInput.set('');
    this.showValueDropdown.set(false);

    setTimeout(() => this.searchInputEl.nativeElement.focus());
  }

  removeChip(col: string) {
    this.activeFilters.update((f) => {
      const { [col]: _, ...rest } = f;
      return rest;
    });
  }

  highlightMatch(item: string): SafeHtml {
    const typed = this.selectedColumn()
      ? this.searchInput().split(':')[1]?.trim() || ''
      : this.searchInput();

    if (!typed) return item;

    // Escape regex special chars in typed input
    const escaped = typed.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');

    const result = item.replace(regex, `<span class="highlight">$1</span>`);

    return this.sanitizer.bypassSecurityTrustHtml(result);
  }
}
