function customersPage() {
  const list = mine();
  return (
    title("Khách hàng") +
    list
      .filter((j) => j.manual)
      .map((j) =>
        panel(
          customer(j) +
            (j.phone ? " · " + esc(j.phone) : "") +
            " · " +
            fmt(j.date) +
            " · " +
            esc(j.title),
        ),
      )
      .join("") +
    ([
      ...new Set(
        list
          .filter((j) => j.owner === u.id && j.offer && !j.manual)
          .map((j) => j.client),
      ),
    ]
      .map((id) =>
        panel(
          title(nameOf(id), btn("Nhắn tin", `chat(${id})`)) +
            list
              .filter((j) => j.client === id)
              .map((j) => fmt(j.date) + " · " + esc(j.title))
              .join("<br>"),
        ),
      )
      .join("") || empty)
  );
}
