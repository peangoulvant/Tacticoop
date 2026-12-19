import * as engine from '../../../engine';
import { palette } from '../../../app/theme.config';
import * as assets from '../../../shared/assets.config';
import { contactTint } from '../services/contact-tint.service';
import { HEX_POINTS, hexCenter, zoneContour } from '../services/hex-geometry.service';

/** Une zone de contact suspect : hexagones remplis à la teinte du contact et contour, sans étiquette ni identifiant public (AB-23, AB-26, AB-63). */
function ContactZone({ contact }: { contact: engine.SuspectContact }) {
  const tint = contactTint(contact.id, palette.contactTints);
  return (
    <g pointerEvents="none" data-testid={`contact-${contact.id}`}>
      {contact.zone.map((hex) => {
        const { x, y } = hexCenter(hex);
        return (
          <polygon
            key={`${hex.col},${hex.row}`}
            points={HEX_POINTS}
            transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
            fill={tint}
            fillOpacity={0.25}
          />
        );
      })}
      <path d={zoneContour(contact.zone)} fill="none" stroke={tint} strokeWidth="1.6" />
    </g>
  );
}

/** Opacité d'un contact identifié « ancien » (AB-27). */
const STALE_OPACITY = 0.55;

/**
 * Un navire identifié par balayage (AB-30) : case rouge (couleur hostile) à la position
 * exacte, silhouette de son type seulement (jamais de sa classe), retournée pour que l'avant
 * fasse face aux alliés, et au-dessus « F C-3 » ou « SM C-3 » (type et identifiant). Un contact
 * « ancien » a un contour en pointillés et une opacité réduite (AB-27).
 */
function IdentifiedContactToken({
  contact,
}: {
  contact: Extract<engine.ObservedContact, { kind: 'identified' }>;
}) {
  const { x, y } = hexCenter(contact.position);
  return (
    <g
      transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
      pointerEvents="none"
      opacity={contact.stale ? STALE_OPACITY : 1}
      data-testid={`contact-${contact.id}`}
      data-stale={contact.stale}
    >
      <polygon
        points={HEX_POINTS}
        transform="scale(0.92)"
        fill={palette.enemy}
        stroke="#ff8a8a"
        strokeWidth="1.4"
        strokeDasharray={contact.stale ? '3 2' : undefined}
      />
      <text
        y="-2.6"
        fontSize="3.6"
        fontWeight="bold"
        textAnchor="middle"
        dominantBaseline="middle"
        fill={palette.text}
      >
        {contact.unitId}
      </text>
      <image
        href={assets.contactTargetIcon[contact.targetType]}
        transform="translate(0 2.6) scale(-1 1)"
        x="-6.5"
        y="-3.5"
        width="13"
        height="7"
        preserveAspectRatio="xMidYMid meet"
      />
    </g>
  );
}

/**
 * Contacts du camp ami, sous les unités : zones suspectes et navires identifiés. Aucune unité
 * hostile n'y figure, et aucune cible réelle n'est désignée (SF-04 §5).
 */
export function ContactOverlay({ contacts }: { contacts: readonly engine.ObservedContact[] }) {
  return (
    <>
      {contacts.map((contact) =>
        contact.kind === 'suspect' ? (
          <ContactZone key={contact.id} contact={contact} />
        ) : (
          <IdentifiedContactToken key={contact.id} contact={contact} />
        ),
      )}
    </>
  );
}
