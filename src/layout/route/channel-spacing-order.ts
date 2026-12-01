import { consistentChannels } from "./channel-coupling.js";

/** Space only components whose track orders preserve every shared bend. */
export function spacingOrders(
  routes: Parameters<typeof consistentChannels>[0],
) {
  const { groups, components } = consistentChannels(routes);
  return components.flatMap((component) =>
    component.orders === null
      ? []
      : component.groups.map((index, at) => ({
          ...groups[index],
          order: component.orders![at],
        })),
  );
}
