import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { formatDate } from '../../core/format';
import type { VersionInfo } from '../../core/models';
import { IconComponent } from '../../ui/icon';
import { releases } from './releases';

@Component({
  selector: 'app-updates',
  imports: [RouterLink, IconComponent],
  templateUrl: './updates.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdatesPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  protected readonly releases = releases;
  protected readonly latest = releases[0];
  protected readonly previous = releases.slice(1);
  protected readonly runningVersion = signal('');
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly formatDate = formatDate;

  ngOnInit(): void {
    void this.loadVersion();
  }

  private async loadVersion(): Promise<void> {
    try {
      const info = await this.api.get<VersionInfo>('/api/version', {
        anonymous: true,
        quiet: true,
      });

      if (info?.version) {
        this.runningVersion.set(info.version);
      }
    } catch {
      // Без версии страница всё равно полезна: список правок важнее номера.
    }
  }

  protected isOutdated(): boolean {
    return Boolean(this.runningVersion()) && this.runningVersion() !== this.latest.version;
  }
}
