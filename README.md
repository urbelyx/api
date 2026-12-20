# api — договор платформы

Слой «Договор». Общий список запросов, ответов и прав между клиентами (`web`, `android`) и ядром (`server`).

## Что внутри
| Папка | Что |
|---|---|
| `openapi/openapi.yaml` | Корень договора (OpenAPI 3.1) |
| `openapi/paths/` | Запросы, файл на раздел |
| `openapi/schemas/` | Формы данных, файл на раздел |
| `rights/permissions.yaml` | Справочник прав: код, название, допустимые охваты |
| `rights/roles.yaml` | Роли по умолчанию (черновик, ждёт утверждения) |
| `scripts/` | Проверки прав и размера файлов |

## Права
Право = `раздел.действие` + охват: `own` (своё), `service` (своя служба), `org` (вся организация).
Каждый закрытый запрос ссылается на одно право через `x-permission`; ядро проверяет его по этому полю.

## Команды
```
npm ci
npm run check   # размер файлов, проверка описания, сборка, права, типы, тесты
```
Результат сборки — в `dist/`: `openapi.json` (договор одним файлом), `rights.json` (права, роли и список запросов с правами для ядра), `types.ts` (типы для клиентов).

## Сейчас в договоре (0.9.0)
| Раздел | Запросы |
|---|---|
| Система | `GET /health` — открыт |
| Вход | `POST /auth/login` (открыт), `POST /auth/logout`, `POST /auth/password`, `PUT /people/{id}/credentials` — логин и временный пароль |
| Права | `GET /me`, `GET /rights/catalog` |
| Сотрудники | `GET/POST /people`, `GET/PATCH /people/{id}` — роли, места в службах (исполнитель, мастер, начальник) |
| Службы | `GET/POST /services`, `GET/PATCH /services/{id}` — порядок доставки задач `deliveryMode`, служба по умолчанию, когда задача поднимается выше `escalation` |
| График дежурств | `GET/POST /services/{id}/duty`, `GET …/duty/now`, `DELETE …/duty/{shiftId}` |
| Виды работ | `GET/POST /work-types`, `PATCH /work-types/{id}` — срок в минутах, служба, признак «оповещение» (обращение становится черновиком оповещения по дому, не задачей) |
| Настройки | `GET/PATCH /settings` — галочка «учитывать отметку „закрыто диспетчером“», порог и окно «возможной аварии» |
| Дома | `GET /houses?q=` — найти дом по адресу; дом задачи определяется по тексту адреса, если не указан; `GET/PUT /houses/services` — распределение домов по участкам |
| Оповещения | `GET /notices` — черновики оповещений жителям по дому (публикации пока нет) |
| Подключения (черновик) | `POST /integration/units`, `/houses`, `/accounts`, `/debt-snapshots`, `/calls` — пачки до 500 записей от агента; `POST /integration/heartbeat`; `GET /integration/state` — метки продолжения. Право `integration.push`, роль `agent`. Словари ядра: `GET/PUT /integration/topic-codes` (тема → вид работ; `applyToOpen` — применить к открытым задачам с нераспознанной темой), `GET /integration/topic-codes/unknown` (темы не из словаря по числу обращений), `/integration/route-codes` (код службы внешней системы → наша служба; `priority` — передача важнее участка дома), `GET/PUT /integration/topic-hints` и `POST …/check` — расшифровка ручной темы оператора в уточнение заголовка; `quietBefore` — старые задачи «тихие» |
| Учёт по приборам (черновик) | Приём: `POST /integration/meters`, `/integration/meter-days` (подключение `metering`, право `integration.push`). Людям: `GET /metering/meters?houseId=`, `PUT …/{id}/link`, `POST …/{id}/unlink`, `GET /metering/link-suggestions` (ядро предлагает дом, ставит человек), `GET …/{id}/days` (пропуски — строки `missing`), `POST /metering/days/{id}/decision` (исключить, вернуть, исправить — исходное не меняется), `GET /metering/outages`, `GET/PATCH /metering/settings` (порог молчания, доля общего сбоя, задачи off/quiet/normal). Права `metering.view`, `metering.manage`, роль `engineer` |
| Канал жителей (черновик) | `POST /channel/events` — событие жителя из мессенджера; `GET /channel/outbox` — ответы к отправке (длинный опрос до 25 с); `POST /channel/outbox/{id}/result`. Право `channel.exchange`, роль `messenger` (бот входит ключом организации). Диалог и решения — в ядре |
| Справка бота (черновик) | `GET /reference/topics`, `PUT /reference/topics/{code}` — готовые ответы организации; бот отвечает только темами «согласовано». Право `settings.manage` |
| Задачи | `GET/POST /tasks` (фильтры `status`, `needsAttention`, `escalated`, `emergency`), `GET /tasks/{id}`, действия `assign`, `start`, `complete`, `confirm`, `cancel`, `classify` (вид работ для нераспознанной темы); уровень подъёма `escalationLevel`; срок и состояние внешней системы `externalDueAt`, `externalState` — только для показа |

## Вход (решение владельца 11.12)
Логин и пароль на сервере. ПИН и отпечаток пальца в приложении только открывают сохранённый ключ на телефоне.
Логин один на всю платформу, временный пароль выдаёт тот, кто управляет сотрудником; при первом входе пароль меняется.

## Нерешённый вопрос, от которого договор не зависит
- **Как задача доходит до исполнителя.** Это настройка каждой службы: `on_duty` — сразу дежурному по графику, `via_master` — в очередь службы для мастера, `manual` — в очередь для любого с правом назначения. Нет дежурного — задача ждёт человека (`needsAttention`).
