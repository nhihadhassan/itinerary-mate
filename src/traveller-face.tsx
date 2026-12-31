import { initials, type GroupPerson } from "./traveller-model";

export function Face({
  person,
  index,
  photo,
}: {
  person: GroupPerson;
  index: number;
  photo?: string | null;
}) {
  return (
    <span aria-hidden="true" className={"traveller-face face-" + (index % 4)}>
      {initials(person.name, person.self)}
      {photo && (
        <img
          key={photo}
          src={photo}
          alt=""
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}
