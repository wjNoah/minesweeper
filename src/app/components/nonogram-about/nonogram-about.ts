import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Plain text about nonograms, for players who are new to them and for search engines. */
@Component({
  selector: 'app-nonogram-about',
  templateUrl: './nonogram-about.html',
  styleUrl: '../about/about.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonogramAbout {}
