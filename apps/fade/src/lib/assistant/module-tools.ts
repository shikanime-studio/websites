import type { ParamSpec, RenderPlugin } from "@shikanime-studio/images";
import type { Ability } from "./assistant-tools";
import { cannot } from "@shikanime-studio/mcp/answers";
import { tools } from "@shikanime-studio/mcp/fade";
import { Effect, Schema } from "effect";
import { GlobalLayerId } from "../edits/edits";
import { findPlugin } from "../plugins/plugins";
import { editingAnswers } from "./assistant-edits";

/**
 * A tool for each rendering module, made from the sliders it declares, so that
 * whoever writes a module does nothing for assistants. It does what `edit_photo`
 * does with "adjust", in a shape that a small model gets right.
 */

const Prefix = "adjust_";

export const moduleToolId = ({ id }: Pick<RenderPlugin, "id">): string =>
  `${Prefix}${id}`;

/** The module that a tool is for, also when it is switched off. */
export const moduleOfTool = (tool: string): RenderPlugin | undefined =>
  tool.startsWith(Prefix) ? findPlugin(tool.slice(Prefix.length)) : undefined;

const settingOf = ({ label, group, min, max, default: normal }: ParamSpec) =>
  Schema.optionalKey(
    Schema.Finite.check(
      Schema.isBetween({ minimum: min, maximum: max }),
    ).annotate({
      description: `${group === undefined ? "" : `${group}: `}${label}. ${normal} leaves the photo as it is`,
    }),
  );

const { photo, base, label } = tools.edit_photo.input.fields;

const overlay = Schema.optionalKey(
  Schema.String.annotate({
    description:
      "The id of an overlay, as get_photo gives it. The whole photo when left out",
  }),
);

const settingsOf = ({ params }: RenderPlugin) => {
  const settings: Record<string, ReturnType<typeof settingOf>> = {};
  for (const [name, spec] of Object.entries(params)) {
    settings[name] = settingOf(spec);
  }
  return Schema.Struct(settings).check(Schema.isMinProperties(1));
};

interface Adjustment {
  readonly photo: string;
  readonly base?: string;
  readonly label?: string;
  readonly overlay?: string;
  readonly settings: Readonly<Record<string, number | undefined>>;
}

const inputOf = (module: RenderPlugin): Schema.Codec<Adjustment, unknown> => {
  const common = { photo, base, label, settings: settingsOf(module) };
  // The frame and the lens are of the whole photo, and take no overlay.
  return module.kind === "frame" || module.kind === "lens"
    ? Schema.Struct(common)
    : Schema.Struct({ ...common, overlay });
};

/** What an assistant can ask of a module that is on. */
export function moduleTool(module: RenderPlugin): Ability {
  const input = inputOf(module);
  const hint = module.hint === undefined ? "" : ` ${module.hint}`;
  return {
    id: moduleToolId(module),
    edits: true,
    told: {
      title: module.label,
      description: `Set ${module.label} on a photo, as one new version that the user can undo.${hint} Settings that are left out stay as they are.`,
      inputSchema: Schema.toJsonSchemaDocument(input).schema,
    },
    answer: (given, registry, by) =>
      Schema.decodeUnknownEffect(input)(given, {
        onExcessProperty: "error",
      }).pipe(
        Effect.mapError(({ message }) => cannot(message)),
        Effect.flatMap(
          ({ settings, overlay: layer = GlobalLayerId, ...rest }) =>
            editingAnswers.edit_photo(
              {
                ...rest,
                commands: Object.entries(settings).map(([param, value]) => ({
                  ...{ _tag: "adjust", layer, module: module.id },
                  ...{ param, value },
                })),
              },
              registry,
              by,
            ),
        ),
      ),
  };
}
