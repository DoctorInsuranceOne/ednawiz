import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
  ElementRef,
  inject,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import {
  EDNA_ICONS,
  EdnaIcon,
  type EdnaPictureOptions,
  type EdnaPicture,
  ɵEdnaPictureLibrary as EdnaPictureLibrary,
  ɵEdnaPopover as EdnaPopover,
  ɵEdnaSwatches as EdnaSwatches,
  ɵPICTURE_LABELS as PICTURE_LABELS,
  ɵpictureTypes as pictureTypes,
  ɵtakePicture as takePicture,
  ɵusualPictures as usualPictures,
} from 'ednawiz';
import type { EdnaOption, ɵSay as Say } from 'ednawiz/rich-text';
import { fileNames, filesOf, setFiles } from './files';
import { isFree } from './free';
import { hasLink, holdsLinks, linkAround, opens } from './links';
import { WORDS, type Word } from './labels';
import { GROUPS, type Setting, keeperOf, readSize, settingsOf } from './settings';
import type { EdnaBuilderSetup } from './setup';
import type { Part, Stage } from './stage';

/** What can be set on what is selected, or on the whole page when nothing is. */
@Component({
  selector: 'edna-builder-settings',
  imports: [EdnaIcon, EdnaPictureLibrary, EdnaPopover, EdnaSwatches],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './settings-panel.html',
  host: { class: 'edna-settings' },
})
export class EdnaBuilderSettings {
  readonly stage = input.required<Stage>();
  readonly setup = input.required<EdnaBuilderSetup>();
  readonly say = input.required<Say>();
  /** Goes up when the page is drawn again at another size. */
  readonly moved = input(0);
  readonly name = input.required<(component: Part) => string>();
  /** Told before something changes more than a style: what is being written has to be on the page first. */
  readonly rewriting = output<void>();
  /** Told when a setting made something to write in, such as a caption: the cursor goes there. */
  readonly writing = output<Part>();

  protected readonly icons = EDNA_ICONS;
  private readonly all = computed(() => settingsOf(this.setup()));
  protected readonly accept = computed(() => pictureTypes(this.setup().pictures).join(','));

  protected readonly component = computed(() => this.stage().selected() ?? this.stage().page);
  /** A sentence about the last thing typed, by the id of its setting. */
  protected readonly problem = linkedSignal<Part, { id: string; text: string } | null>({
    source: this.component,
    computation: () => null,
  });

  protected readonly groups = computed(() => {
    const stage = this.stage();
    stage.version();
    stage.at();
    const component = this.component();
    const fitting = this.all().filter((setting) => setting.fits(stage, component));
    return GROUPS.map(([id, label]) => ({
      id,
      label,
      settings: fitting
        .filter((setting) => setting.group === id)
        .map((setting) => ({
          setting,
          options: [...(setting.options ?? []), ...(setting.optionsOf?.(stage, component) ?? [])],
          ...this.read(setting, component),
        })),
    })).filter(({ settings }) => settings.length);
  });

  /** A sentence about something the person may not have noticed. */
  protected readonly note = computed((): Word | null => {
    if (this.outside()) return 'page.say.outside';
    const stage = this.stage();
    stage.version();
    const component = this.component();
    if (component === stage.page) return null;
    if (stage.kind(component) === 'element' && !stage.elements.of(component)) {
      return 'page.say.unknownElement';
    }
    if (linkAround(stage, component)) {
      // A button is there to open something, so it is said before an address is typed.
      const isButton = stage.kind(component) === 'button';
      return isButton || hasLink(stage, component) ? 'page.say.linkIn' : null;
    }
    if (!opens(component)) return null;
    if (holdsLinks(stage, component)) return 'page.say.linksIn';
    const nameless = stage.kind(component) === 'picture' && !component.getAttributes()['alt'];
    return nameless ? 'page.say.nameless' : null;
  });

  /** The other files of the picture that is selected, by their kinds: 'AVIF', 'WEBP'. */
  protected readonly files = computed(() => {
    const stage = this.stage();
    stage.version();
    const component = this.component();
    return stage.kind(component) === 'picture' ? fileNames(filesOf(component)).join(', ') : '';
  });

  /** Part of something free is off the screen, where nobody will see it. */
  private readonly outside = computed(() => {
    const stage = this.stage();
    stage.version();
    stage.at();
    this.moved();
    const component = this.component();
    if (!stage.isThere(component) || !isFree(stage, component)) return false;
    const { left, width } = stage.box(component);
    return left < -1 || left + width > stage.box(stage.page).width + 1;
  });

  protected word(word: Word): string {
    return this.say()(word, WORDS[word]);
  }

  protected optionLabel(setting: Setting, option: EdnaOption): string {
    return setting.id === 'font' && option.value
      ? option.label
      : this.say()(`page.set.${setting.id}.${option.value || 'none'}`, option.label);
  }

  protected known(options: readonly EdnaOption[], value: string): boolean {
    return options.some((option) => option.value === value);
  }

  private read(setting: Setting, component: Part): { value: string; usual: string; own: boolean } {
    const stage = this.stage();
    const { property } = setting;
    const keeper = keeperOf(stage, setting, component);
    const value = setting.read
      ? setting.read(stage, component)
      : property
        ? (stage.style(keeper)[property] ?? '')
        : '';
    const element = stage.element(keeper);
    const drawn =
      property && element
        ? (element.ownerDocument.defaultView
            ?.getComputedStyle(element)
            .getPropertyValue(property) ?? '')
        : '';
    return {
      value,
      usual: drawn.replace(/(\d+\.\d)\d+/g, '$1'),
      own: !!property && stage.own(keeper)[property] !== undefined,
    };
  }

  protected set(setting: Setting, typed: string): void {
    const stage = this.stage();
    const component = this.component();
    const { property } = setting;
    let value = typed;
    if (setting.control === 'size') {
      const size = readSize(typed);
      if (size === null) {
        this.complain(setting, 'page.say.size');
        return;
      }
      value = size;
    }
    if (!property) this.rewriting.emit();
    let problem: string | undefined;
    stage.edit(() => {
      if (setting.write) problem = setting.write(stage, component, value);
      else if (property) {
        const keeper = keeperOf(stage, setting, component);
        stage.setStyle(keeper, { [property]: value || null });
      }
    });
    if (problem) this.complain(setting, problem as Word);
    else this.problem.set(null);
    const next = problem ? null : setting.next?.(stage, component);
    if (next) this.writing.emit(next);
  }

  /** What comes with a picture that was chosen: what it shows, and the other files of itself. */
  private with(setting: Setting, component: Part, picture: Omit<EdnaPicture, 'src'>): void {
    if (setting.id !== 'picture') return; // a background is one file
    const { alt, sources = [] } = picture;
    if (!alt && !sources.length) return;
    this.stage().edit(() => {
      // What was said before was about the picture before.
      if (alt) component.addAttributes({ alt });
      setFiles(component, sources);
    });
  }

  protected reset(setting: Setting): void {
    const stage = this.stage();
    const keeper = keeperOf(stage, setting, this.component());
    stage.edit(() => stage.setStyle(keeper, { [setting.property!]: null }));
    this.problem.set(null);
  }

  private complain(setting: Setting, word: Word): void {
    this.problem.set({ id: setting.id, text: this.word(word) });
  }

  protected setPicture(setting: Setting, src: string): void {
    const accepts = this.pictures().accepts ?? usualPictures;
    if (src.trim() && !accepts(src.trim())) this.complain(setting, 'page.say.address');
    else this.set(setting, src);
  }

  private readonly library = viewChild(EdnaPictureLibrary);
  /** The setting the window with the app's pictures was opened for. */
  private asking: { setting: Setting; component: Part } | null = null;

  protected fromLibrary(setting: Setting): void {
    this.asking = { setting, component: this.component() };
    this.library()?.open();
  }

  protected choose(picture: EdnaPicture): void {
    const { asking } = this;
    this.asking = null;
    if (!asking || asking.component !== this.component()) return; // something else was selected meanwhile
    const { setting, component } = asking;
    this.set(setting, picture.src);
    this.with(setting, component, picture);
  }

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Goes to the first thing that can be set, for something that is changed here and not on the page. */
  focus(): void {
    this.element
      .querySelector<HTMLElement>('.edna-settings__one :is(input, select, textarea)')
      ?.focus();
  }

  private pictures(): EdnaPictureOptions {
    return this.setup().pictures;
  }

  protected async take(setting: Setting, box: HTMLInputElement): Promise<void> {
    const file = box.files?.[0];
    box.value = ''; // so that choosing the same file again is noticed
    if (!file) return;
    const component = this.component();
    const { src, sources, alt, problem } = await takePicture(file, this.pictures(), (key) =>
      this.say()(key, PICTURE_LABELS[key]),
    );
    if (component !== this.component()) return; // something else was selected meanwhile
    if (problem) this.problem.set({ id: setting.id, text: problem });
    else if (src) {
      this.set(setting, src);
      this.with(setting, component, { sources, alt });
    }
  }
}
