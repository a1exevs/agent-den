var __defProp = Object.defineProperty, __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty, __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value, __spreadValues = (a, b) => {
  for (var prop in b ||= {}) __hasOwnProp.call(b, prop) && __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols) for (var prop of __getOwnPropSymbols(b)) __propIsEnum.call(b, prop) && __defNormalProp(a, prop, b[prop]);
  return a;
}, __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var activeConsumer = null, inNotificationPhase = false, epoch = 1, postProducerCreatedFn = null, SIGNAL = /* @__PURE__ */ Symbol("SIGNAL");
function setActiveConsumer(consumer) {
  let prev = activeConsumer;
  return activeConsumer = consumer, prev;
}
function getActiveConsumer() {
  return activeConsumer;
}
var REACTIVE_NODE = { version: 0, lastCleanEpoch: 0, dirty: false, producers: void 0, producersTail: void 0, consumers: void 0, consumersTail: void 0, recomputing: false, consumerAllowSignalWrites: false, consumerIsAlwaysLive: false, kind: "unknown", producerMustRecompute: () => false, producerRecomputeValue: () => {
}, consumerMarkedDirty: () => {
}, consumerOnSignalRead: () => {
} };
function producerAccessed(node) {
  if (inNotificationPhase) throw new Error("");
  if (activeConsumer === null) return;
  activeConsumer.consumerOnSignalRead(node);
  let prevProducerLink = activeConsumer.producersTail;
  if (prevProducerLink !== void 0 && prevProducerLink.producer === node) return;
  let nextProducerLink, isRecomputing = activeConsumer.recomputing;
  if (isRecomputing && (nextProducerLink = prevProducerLink !== void 0 ? prevProducerLink.nextProducer : activeConsumer.producers, nextProducerLink !== void 0 && nextProducerLink.producer === node)) {
    activeConsumer.producersTail = nextProducerLink, nextProducerLink.lastReadVersion = node.version, nextProducerLink.knownValidAtEpoch = epoch;
    return;
  }
  let prevConsumerLink = node.consumersTail;
  if (prevConsumerLink !== void 0 && prevConsumerLink.consumer === activeConsumer && (!isRecomputing || prevConsumerLink.knownValidAtEpoch === epoch)) return;
  let isLive = consumerIsLive(activeConsumer), newLink = { producer: node, consumer: activeConsumer, nextProducer: nextProducerLink, prevConsumer: void 0, knownValidAtEpoch: epoch, lastReadVersion: node.version, nextConsumer: void 0 };
  activeConsumer.producersTail = newLink, prevProducerLink !== void 0 ? prevProducerLink.nextProducer = newLink : activeConsumer.producers = newLink, isLive && producerAddLiveConsumer(node, newLink);
}
function producerIncrementEpoch() {
  epoch++;
}
function producerUpdateValueVersion(node) {
  if (!(consumerIsLive(node) && !node.dirty) && !(!node.dirty && node.lastCleanEpoch === epoch)) {
    if (!node.producerMustRecompute(node) && !consumerPollProducersForChange(node)) {
      producerMarkClean(node);
      return;
    }
    node.producerRecomputeValue(node), producerMarkClean(node);
  }
}
function producerNotifyConsumers(node) {
  if (node.consumers === void 0) return;
  let prev = inNotificationPhase;
  inNotificationPhase = true;
  try {
    for (let link = node.consumers; link !== void 0; link = link.nextConsumer) {
      let consumer = link.consumer;
      consumer.dirty || consumerMarkDirty(consumer);
    }
  } finally {
    inNotificationPhase = prev;
  }
}
function producerUpdatesAllowed() {
  return activeConsumer?.consumerAllowSignalWrites !== false;
}
function consumerMarkDirty(node) {
  node.dirty = true, producerNotifyConsumers(node), node.consumerMarkedDirty?.(node);
}
function producerMarkClean(node) {
  node.dirty = false, node.lastCleanEpoch = epoch;
}
function consumerBeforeComputation(node) {
  return node && resetConsumerBeforeComputation(node), setActiveConsumer(node);
}
function resetConsumerBeforeComputation(node) {
  if (node.producersTail?.knownValidAtEpoch === epoch) {
    let producer = node.producers;
    for (; producer !== void 0; ) producer.knownValidAtEpoch = null, producer = producer.nextProducer;
  }
  node.producersTail = void 0, node.recomputing = true;
}
function consumerAfterComputation(node, prevConsumer) {
  setActiveConsumer(prevConsumer), node && finalizeConsumerAfterComputation(node);
}
function finalizeConsumerAfterComputation(node) {
  node.recomputing = false;
  let producersTail = node.producersTail, toRemove = producersTail !== void 0 ? producersTail.nextProducer : node.producers;
  if (toRemove !== void 0) {
    if (consumerIsLive(node)) do
      toRemove = producerRemoveLiveConsumerLink(toRemove);
    while (toRemove !== void 0);
    producersTail !== void 0 ? producersTail.nextProducer = void 0 : node.producers = void 0;
  }
}
function consumerPollProducersForChange(node) {
  for (let link = node.producers; link !== void 0; link = link.nextProducer) {
    let producer = link.producer, seenVersion = link.lastReadVersion;
    if (seenVersion !== producer.version || (producerUpdateValueVersion(producer), seenVersion !== producer.version)) return true;
  }
  return false;
}
function consumerDestroy(node) {
  if (consumerIsLive(node)) {
    let link = node.producers;
    for (; link !== void 0; ) link = producerRemoveLiveConsumerLink(link);
  }
  node.producers = void 0, node.producersTail = void 0, node.consumers = void 0, node.consumersTail = void 0;
}
function producerAddLiveConsumer(node, link) {
  let consumersTail = node.consumersTail, wasLive = consumerIsLive(node);
  if (consumersTail !== void 0 ? (link.nextConsumer = consumersTail.nextConsumer, consumersTail.nextConsumer = link) : (link.nextConsumer = void 0, node.consumers = link), link.prevConsumer = consumersTail, node.consumersTail = link, !wasLive) for (let link2 = node.producers; link2 !== void 0; link2 = link2.nextProducer) producerAddLiveConsumer(link2.producer, link2);
}
function producerRemoveLiveConsumerLink(link) {
  let producer = link.producer, nextProducer = link.nextProducer, nextConsumer = link.nextConsumer, prevConsumer = link.prevConsumer;
  if (link.nextConsumer = void 0, link.prevConsumer = void 0, nextConsumer !== void 0 ? nextConsumer.prevConsumer = prevConsumer : producer.consumersTail = prevConsumer, prevConsumer !== void 0) prevConsumer.nextConsumer = nextConsumer;
  else if (producer.consumers = nextConsumer, !consumerIsLive(producer)) {
    let producerLink = producer.producers;
    for (; producerLink !== void 0; ) producerLink = producerRemoveLiveConsumerLink(producerLink);
  }
  return nextProducer;
}
function consumerIsLive(node) {
  return node.consumerIsAlwaysLive || node.consumers !== void 0;
}
function runPostProducerCreatedFn(node) {
  postProducerCreatedFn?.(node);
}
function defaultEquals(a, b) {
  return Object.is(a, b);
}
function createComputed(computation, equal) {
  let node = Object.create(COMPUTED_NODE);
  node.computation = computation, equal !== void 0 && (node.equal = equal);
  let computed2 = () => {
    if (producerUpdateValueVersion(node), producerAccessed(node), node.value === ERRORED) throw node.error;
    return node.value;
  };
  return computed2[SIGNAL] = node, runPostProducerCreatedFn(node), computed2;
}
var UNSET = /* @__PURE__ */ Symbol("UNSET"), COMPUTING = /* @__PURE__ */ Symbol("COMPUTING"), ERRORED = /* @__PURE__ */ Symbol("ERRORED"), COMPUTED_NODE = __spreadProps(__spreadValues({}, REACTIVE_NODE), { value: UNSET, dirty: true, error: null, equal: defaultEquals, kind: "computed", producerMustRecompute(node) {
  return node.value === UNSET || node.value === COMPUTING;
}, producerRecomputeValue(node) {
  if (node.value === COMPUTING) throw new Error("");
  let oldValue = node.value;
  node.value = COMPUTING;
  let prevConsumer = consumerBeforeComputation(node), newValue, wasEqual = false;
  try {
    newValue = node.computation(), setActiveConsumer(null), wasEqual = oldValue !== UNSET && oldValue !== ERRORED && newValue !== ERRORED && node.equal(oldValue, newValue);
  } catch (err) {
    newValue = ERRORED, node.error = err;
  } finally {
    consumerAfterComputation(node, prevConsumer);
  }
  if (wasEqual) {
    node.value = oldValue;
    return;
  }
  node.value = newValue, node.version++;
} });
function defaultThrowError() {
  throw new Error();
}
var throwInvalidWriteToSignalErrorFn = defaultThrowError;
function throwInvalidWriteToSignalError(node) {
  throwInvalidWriteToSignalErrorFn(node);
}
function setThrowInvalidWriteToSignalError(fn) {
  throwInvalidWriteToSignalErrorFn = fn;
}
var postSignalSetFn = null;
function createSignal(initialValue, equal) {
  let node = Object.create(SIGNAL_NODE);
  node.value = initialValue, equal !== void 0 && (node.equal = equal);
  let getter = () => signalGetFn(node);
  return getter[SIGNAL] = node, runPostProducerCreatedFn(node), [getter, (newValue) => signalSetFn(node, newValue), (updateFn) => signalUpdateFn(node, updateFn)];
}
function signalGetFn(node) {
  return producerAccessed(node), node.value;
}
function signalSetFn(node, newValue) {
  producerUpdatesAllowed() || throwInvalidWriteToSignalError(node), node.equal(node.value, newValue) || (node.value = newValue, signalValueChanged(node));
}
function signalUpdateFn(node, updater) {
  producerUpdatesAllowed() || throwInvalidWriteToSignalError(node), signalSetFn(node, updater(node.value));
}
var SIGNAL_NODE = __spreadProps(__spreadValues({}, REACTIVE_NODE), { equal: defaultEquals, value: void 0, kind: "signal" });
function signalValueChanged(node) {
  node.version++, producerIncrementEpoch(), producerNotifyConsumers(node), postSignalSetFn?.(node);
}
var BASE_EFFECT_NODE = __spreadProps(__spreadValues({}, REACTIVE_NODE), { consumerIsAlwaysLive: true, consumerAllowSignalWrites: true, dirty: true, kind: "effect" });
function runEffect(node) {
  if (node.dirty = false, node.version > 0 && !consumerPollProducersForChange(node)) return;
  node.version++;
  let prevNode = consumerBeforeComputation(node);
  try {
    node.cleanup(), node.fn();
  } finally {
    consumerAfterComputation(node, prevNode);
  }
}
var _currentInjector;
function getCurrentInjector() {
  return _currentInjector;
}
function setCurrentInjector(injector) {
  let former = _currentInjector;
  return _currentInjector = injector, former;
}
var NOT_FOUND = /* @__PURE__ */ Symbol("NotFound");
function isNotFound(e) {
  return e === NOT_FOUND || e?.name === "\u0275NotFound";
}
function createLinkedSignal(sourceFn, computationFn, equalityFn) {
  let node = Object.create(LINKED_SIGNAL_NODE);
  node.source = sourceFn, node.computation = computationFn, equalityFn != null && (node.equal = equalityFn);
  let getter = () => {
    if (producerUpdateValueVersion(node), producerAccessed(node), node.value === ERRORED) throw node.error;
    return node.value;
  };
  return getter[SIGNAL] = node, runPostProducerCreatedFn(node), getter;
}
function linkedSignalSetFn(node, newValue) {
  producerUpdateValueVersion(node), signalSetFn(node, newValue), producerMarkClean(node);
}
function linkedSignalUpdateFn(node, updater) {
  if (producerUpdateValueVersion(node), node.value === ERRORED) throw node.error;
  signalUpdateFn(node, updater), producerMarkClean(node);
}
var LINKED_SIGNAL_NODE = __spreadProps(__spreadValues({}, REACTIVE_NODE), { value: UNSET, dirty: true, error: null, equal: defaultEquals, kind: "linkedSignal", producerMustRecompute(node) {
  return node.value === UNSET || node.value === COMPUTING;
}, producerRecomputeValue(node) {
  if (node.value === COMPUTING) throw new Error("");
  let oldValue = node.value;
  node.value = COMPUTING;
  let prevConsumer = consumerBeforeComputation(node), newValue, wasEqual = false;
  try {
    let newSourceValue = node.source(), oldValueValid = oldValue !== UNSET && oldValue !== ERRORED, prev = oldValueValid ? { source: node.sourceValue, value: oldValue } : void 0;
    newValue = node.computation(newSourceValue, prev), node.sourceValue = newSourceValue, setActiveConsumer(null), wasEqual = oldValueValid && newValue !== ERRORED && node.equal(oldValue, newValue);
  } catch (err) {
    newValue = ERRORED, node.error = err;
  } finally {
    consumerAfterComputation(node, prevConsumer);
  }
  if (wasEqual) {
    node.value = oldValue;
    return;
  }
  node.value = newValue, node.version++;
} });
function untracked(nonReactiveReadsFn) {
  let prevConsumer = setActiveConsumer(null);
  try {
    return nonReactiveReadsFn();
  } finally {
    setActiveConsumer(prevConsumer);
  }
}
function isFunction(value) {
  return typeof value == "function";
}
function createErrorClass(createImpl) {
  let ctorFunc = createImpl((instance) => {
    Error.call(instance), instance.stack = new Error().stack;
  });
  return ctorFunc.prototype = Object.create(Error.prototype), ctorFunc.prototype.constructor = ctorFunc, ctorFunc;
}
var UnsubscriptionError = createErrorClass((_super) => function(errors) {
  _super(this), this.message = errors ? `${errors.length} errors occurred during unsubscription:
${errors.map((err, i) => `${i + 1}) ${err.toString()}`).join(`
  `)}` : "", this.name = "UnsubscriptionError", this.errors = errors;
});
function arrRemove(arr, item) {
  if (arr) {
    let index = arr.indexOf(item);
    0 <= index && arr.splice(index, 1);
  }
}
var Subscription = class _Subscription {
  constructor(initialTeardown) {
    this.initialTeardown = initialTeardown, this.closed = false, this._parentage = null, this._finalizers = null;
  }
  unsubscribe() {
    let errors;
    if (!this.closed) {
      this.closed = true;
      let { _parentage } = this;
      if (_parentage) if (this._parentage = null, Array.isArray(_parentage)) for (let parent of _parentage) parent.remove(this);
      else _parentage.remove(this);
      let { initialTeardown: initialFinalizer } = this;
      if (isFunction(initialFinalizer)) try {
        initialFinalizer();
      } catch (e) {
        errors = e instanceof UnsubscriptionError ? e.errors : [e];
      }
      let { _finalizers } = this;
      if (_finalizers) {
        this._finalizers = null;
        for (let finalizer of _finalizers) try {
          execFinalizer(finalizer);
        } catch (err) {
          errors = errors ?? [], err instanceof UnsubscriptionError ? errors = [...errors, ...err.errors] : errors.push(err);
        }
      }
      if (errors) throw new UnsubscriptionError(errors);
    }
  }
  add(teardown) {
    var _a;
    if (teardown && teardown !== this) if (this.closed) execFinalizer(teardown);
    else {
      if (teardown instanceof _Subscription) {
        if (teardown.closed || teardown._hasParent(this)) return;
        teardown._addParent(this);
      }
      (this._finalizers = (_a = this._finalizers) !== null && _a !== void 0 ? _a : []).push(teardown);
    }
  }
  _hasParent(parent) {
    let { _parentage } = this;
    return _parentage === parent || Array.isArray(_parentage) && _parentage.includes(parent);
  }
  _addParent(parent) {
    let { _parentage } = this;
    this._parentage = Array.isArray(_parentage) ? (_parentage.push(parent), _parentage) : _parentage ? [_parentage, parent] : parent;
  }
  _removeParent(parent) {
    let { _parentage } = this;
    _parentage === parent ? this._parentage = null : Array.isArray(_parentage) && arrRemove(_parentage, parent);
  }
  remove(teardown) {
    let { _finalizers } = this;
    _finalizers && arrRemove(_finalizers, teardown), teardown instanceof _Subscription && teardown._removeParent(this);
  }
};
Subscription.EMPTY = (() => {
  let empty2 = new Subscription();
  return empty2.closed = true, empty2;
})();
var EMPTY_SUBSCRIPTION = Subscription.EMPTY;
function isSubscription(value) {
  return value instanceof Subscription || value && "closed" in value && isFunction(value.remove) && isFunction(value.add) && isFunction(value.unsubscribe);
}
function execFinalizer(finalizer) {
  isFunction(finalizer) ? finalizer() : finalizer.unsubscribe();
}
var config = { onUnhandledError: null, onStoppedNotification: null, Promise: void 0, useDeprecatedSynchronousErrorHandling: false, useDeprecatedNextContext: false };
var timeoutProvider = { setTimeout(handler, timeout, ...args) {
  let { delegate } = timeoutProvider;
  return delegate?.setTimeout ? delegate.setTimeout(handler, timeout, ...args) : setTimeout(handler, timeout, ...args);
}, clearTimeout(handle) {
  let { delegate } = timeoutProvider;
  return (delegate?.clearTimeout || clearTimeout)(handle);
}, delegate: void 0 };
function reportUnhandledError(err) {
  timeoutProvider.setTimeout(() => {
    let { onUnhandledError } = config;
    if (onUnhandledError) onUnhandledError(err);
    else throw err;
  });
}
function noop() {
}
var COMPLETE_NOTIFICATION = createNotification("C", void 0, void 0);
function errorNotification(error) {
  return createNotification("E", void 0, error);
}
function nextNotification(value) {
  return createNotification("N", value, void 0);
}
function createNotification(kind, value, error) {
  return { kind, value, error };
}
var context = null;
function errorContext(cb) {
  if (config.useDeprecatedSynchronousErrorHandling) {
    let isRoot = !context;
    if (isRoot && (context = { errorThrown: false, error: null }), cb(), isRoot) {
      let { errorThrown, error } = context;
      if (context = null, errorThrown) throw error;
    }
  } else cb();
}
function captureError(err) {
  config.useDeprecatedSynchronousErrorHandling && context && (context.errorThrown = true, context.error = err);
}
var Subscriber = class extends Subscription {
  constructor(destination) {
    super(), this.isStopped = false, destination ? (this.destination = destination, isSubscription(destination) && destination.add(this)) : this.destination = EMPTY_OBSERVER;
  }
  static create(next, error, complete) {
    return new SafeSubscriber(next, error, complete);
  }
  next(value) {
    this.isStopped ? handleStoppedNotification(nextNotification(value), this) : this._next(value);
  }
  error(err) {
    this.isStopped ? handleStoppedNotification(errorNotification(err), this) : (this.isStopped = true, this._error(err));
  }
  complete() {
    this.isStopped ? handleStoppedNotification(COMPLETE_NOTIFICATION, this) : (this.isStopped = true, this._complete());
  }
  unsubscribe() {
    this.closed || (this.isStopped = true, super.unsubscribe(), this.destination = null);
  }
  _next(value) {
    this.destination.next(value);
  }
  _error(err) {
    try {
      this.destination.error(err);
    } finally {
      this.unsubscribe();
    }
  }
  _complete() {
    try {
      this.destination.complete();
    } finally {
      this.unsubscribe();
    }
  }
}, _bind = Function.prototype.bind;
function bind(fn, thisArg) {
  return _bind.call(fn, thisArg);
}
var ConsumerObserver = class {
  constructor(partialObserver) {
    this.partialObserver = partialObserver;
  }
  next(value) {
    let { partialObserver } = this;
    if (partialObserver.next) try {
      partialObserver.next(value);
    } catch (error) {
      handleUnhandledError(error);
    }
  }
  error(err) {
    let { partialObserver } = this;
    if (partialObserver.error) try {
      partialObserver.error(err);
    } catch (error) {
      handleUnhandledError(error);
    }
    else handleUnhandledError(err);
  }
  complete() {
    let { partialObserver } = this;
    if (partialObserver.complete) try {
      partialObserver.complete();
    } catch (error) {
      handleUnhandledError(error);
    }
  }
}, SafeSubscriber = class extends Subscriber {
  constructor(observerOrNext, error, complete) {
    super();
    let partialObserver;
    if (isFunction(observerOrNext) || !observerOrNext) partialObserver = { next: observerOrNext ?? void 0, error: error ?? void 0, complete: complete ?? void 0 };
    else {
      let context3;
      this && config.useDeprecatedNextContext ? (context3 = Object.create(observerOrNext), context3.unsubscribe = () => this.unsubscribe(), partialObserver = { next: observerOrNext.next && bind(observerOrNext.next, context3), error: observerOrNext.error && bind(observerOrNext.error, context3), complete: observerOrNext.complete && bind(observerOrNext.complete, context3) }) : partialObserver = observerOrNext;
    }
    this.destination = new ConsumerObserver(partialObserver);
  }
};
function handleUnhandledError(error) {
  config.useDeprecatedSynchronousErrorHandling ? captureError(error) : reportUnhandledError(error);
}
function defaultErrorHandler(err) {
  throw err;
}
function handleStoppedNotification(notification, subscriber) {
  let { onStoppedNotification } = config;
  onStoppedNotification && timeoutProvider.setTimeout(() => onStoppedNotification(notification, subscriber));
}
var EMPTY_OBSERVER = { closed: true, next: noop, error: defaultErrorHandler, complete: noop };
var observable = typeof Symbol == "function" && Symbol.observable || "@@observable";
function identity(x) {
  return x;
}
function pipe(...fns) {
  return pipeFromArray(fns);
}
function pipeFromArray(fns) {
  return fns.length === 0 ? identity : fns.length === 1 ? fns[0] : function(input2) {
    return fns.reduce((prev, fn) => fn(prev), input2);
  };
}
var Observable = class _Observable {
  constructor(subscribe) {
    subscribe && (this._subscribe = subscribe);
  }
  lift(operator) {
    let observable2 = new _Observable();
    return observable2.source = this, observable2.operator = operator, observable2;
  }
  subscribe(observerOrNext, error, complete) {
    let subscriber = isSubscriber(observerOrNext) ? observerOrNext : new SafeSubscriber(observerOrNext, error, complete);
    return errorContext(() => {
      let { operator, source } = this;
      subscriber.add(operator ? operator.call(subscriber, source) : source ? this._subscribe(subscriber) : this._trySubscribe(subscriber));
    }), subscriber;
  }
  _trySubscribe(sink) {
    try {
      return this._subscribe(sink);
    } catch (err) {
      sink.error(err);
    }
  }
  forEach(next, promiseCtor) {
    return promiseCtor = getPromiseCtor(promiseCtor), new promiseCtor((resolve, reject) => {
      let subscriber = new SafeSubscriber({ next: (value) => {
        try {
          next(value);
        } catch (err) {
          reject(err), subscriber.unsubscribe();
        }
      }, error: reject, complete: resolve });
      this.subscribe(subscriber);
    });
  }
  _subscribe(subscriber) {
    var _a;
    return (_a = this.source) === null || _a === void 0 ? void 0 : _a.subscribe(subscriber);
  }
  [observable]() {
    return this;
  }
  pipe(...operations) {
    return pipeFromArray(operations)(this);
  }
  toPromise(promiseCtor) {
    return promiseCtor = getPromiseCtor(promiseCtor), new promiseCtor((resolve, reject) => {
      let value;
      this.subscribe((x) => value = x, (err) => reject(err), () => resolve(value));
    });
  }
};
Observable.create = (subscribe) => new Observable(subscribe);
function getPromiseCtor(promiseCtor) {
  var _a;
  return (_a = promiseCtor ?? config.Promise) !== null && _a !== void 0 ? _a : Promise;
}
function isObserver(value) {
  return value && isFunction(value.next) && isFunction(value.error) && isFunction(value.complete);
}
function isSubscriber(value) {
  return value && value instanceof Subscriber || isObserver(value) && isSubscription(value);
}
function hasLift(source) {
  return isFunction(source?.lift);
}
function operate(init) {
  return (source) => {
    if (hasLift(source)) return source.lift(function(liftedSource) {
      try {
        return init(liftedSource, this);
      } catch (err) {
        this.error(err);
      }
    });
    throw new TypeError("Unable to lift unknown Observable type");
  };
}
function createOperatorSubscriber(destination, onNext, onComplete, onError, onFinalize) {
  return new OperatorSubscriber(destination, onNext, onComplete, onError, onFinalize);
}
var OperatorSubscriber = class extends Subscriber {
  constructor(destination, onNext, onComplete, onError, onFinalize, shouldUnsubscribe) {
    super(destination), this.onFinalize = onFinalize, this.shouldUnsubscribe = shouldUnsubscribe, this._next = onNext ? function(value) {
      try {
        onNext(value);
      } catch (err) {
        destination.error(err);
      }
    } : super._next, this._error = onError ? function(err) {
      try {
        onError(err);
      } catch (err2) {
        destination.error(err2);
      } finally {
        this.unsubscribe();
      }
    } : super._error, this._complete = onComplete ? function() {
      try {
        onComplete();
      } catch (err) {
        destination.error(err);
      } finally {
        this.unsubscribe();
      }
    } : super._complete;
  }
  unsubscribe() {
    var _a;
    if (!this.shouldUnsubscribe || this.shouldUnsubscribe()) {
      let { closed } = this;
      super.unsubscribe(), !closed && ((_a = this.onFinalize) === null || _a === void 0 || _a.call(this));
    }
  }
};
var ObjectUnsubscribedError = createErrorClass((_super) => function() {
  _super(this), this.name = "ObjectUnsubscribedError", this.message = "object unsubscribed";
});
var Subject = class extends Observable {
  constructor() {
    super(), this.closed = false, this.currentObservers = null, this.observers = [], this.isStopped = false, this.hasError = false, this.thrownError = null;
  }
  lift(operator) {
    let subject = new AnonymousSubject(this, this);
    return subject.operator = operator, subject;
  }
  _throwIfClosed() {
    if (this.closed) throw new ObjectUnsubscribedError();
  }
  next(value) {
    errorContext(() => {
      if (this._throwIfClosed(), !this.isStopped) {
        this.currentObservers || (this.currentObservers = Array.from(this.observers));
        for (let observer of this.currentObservers) observer.next(value);
      }
    });
  }
  error(err) {
    errorContext(() => {
      if (this._throwIfClosed(), !this.isStopped) {
        this.hasError = this.isStopped = true, this.thrownError = err;
        let { observers } = this;
        for (; observers.length; ) observers.shift().error(err);
      }
    });
  }
  complete() {
    errorContext(() => {
      if (this._throwIfClosed(), !this.isStopped) {
        this.isStopped = true;
        let { observers } = this;
        for (; observers.length; ) observers.shift().complete();
      }
    });
  }
  unsubscribe() {
    this.isStopped = this.closed = true, this.observers = this.currentObservers = null;
  }
  get observed() {
    var _a;
    return ((_a = this.observers) === null || _a === void 0 ? void 0 : _a.length) > 0;
  }
  _trySubscribe(subscriber) {
    return this._throwIfClosed(), super._trySubscribe(subscriber);
  }
  _subscribe(subscriber) {
    return this._throwIfClosed(), this._checkFinalizedStatuses(subscriber), this._innerSubscribe(subscriber);
  }
  _innerSubscribe(subscriber) {
    let { hasError, isStopped, observers } = this;
    return hasError || isStopped ? EMPTY_SUBSCRIPTION : (this.currentObservers = null, observers.push(subscriber), new Subscription(() => {
      this.currentObservers = null, arrRemove(observers, subscriber);
    }));
  }
  _checkFinalizedStatuses(subscriber) {
    let { hasError, thrownError, isStopped } = this;
    hasError ? subscriber.error(thrownError) : isStopped && subscriber.complete();
  }
  asObservable() {
    let observable2 = new Observable();
    return observable2.source = this, observable2;
  }
};
Subject.create = (destination, source) => new AnonymousSubject(destination, source);
var AnonymousSubject = class extends Subject {
  constructor(destination, source) {
    super(), this.destination = destination, this.source = source;
  }
  next(value) {
    var _a, _b;
    (_b = (_a = this.destination) === null || _a === void 0 ? void 0 : _a.next) === null || _b === void 0 || _b.call(_a, value);
  }
  error(err) {
    var _a, _b;
    (_b = (_a = this.destination) === null || _a === void 0 ? void 0 : _a.error) === null || _b === void 0 || _b.call(_a, err);
  }
  complete() {
    var _a, _b;
    (_b = (_a = this.destination) === null || _a === void 0 ? void 0 : _a.complete) === null || _b === void 0 || _b.call(_a);
  }
  _subscribe(subscriber) {
    var _a, _b;
    return (_b = (_a = this.source) === null || _a === void 0 ? void 0 : _a.subscribe(subscriber)) !== null && _b !== void 0 ? _b : EMPTY_SUBSCRIPTION;
  }
};
var BehaviorSubject = class extends Subject {
  constructor(_value) {
    super(), this._value = _value;
  }
  get value() {
    return this.getValue();
  }
  _subscribe(subscriber) {
    let subscription = super._subscribe(subscriber);
    return !subscription.closed && subscriber.next(this._value), subscription;
  }
  getValue() {
    let { hasError, thrownError, _value } = this;
    if (hasError) throw thrownError;
    return this._throwIfClosed(), _value;
  }
  next(value) {
    super.next(this._value = value);
  }
};
var dateTimestampProvider = { now() {
  return (dateTimestampProvider.delegate || Date).now();
}, delegate: void 0 };
var ReplaySubject = class extends Subject {
  constructor(_bufferSize = 1 / 0, _windowTime = 1 / 0, _timestampProvider = dateTimestampProvider) {
    super(), this._bufferSize = _bufferSize, this._windowTime = _windowTime, this._timestampProvider = _timestampProvider, this._buffer = [], this._infiniteTimeWindow = true, this._infiniteTimeWindow = _windowTime === 1 / 0, this._bufferSize = Math.max(1, _bufferSize), this._windowTime = Math.max(1, _windowTime);
  }
  next(value) {
    let { isStopped, _buffer, _infiniteTimeWindow, _timestampProvider, _windowTime } = this;
    isStopped || (_buffer.push(value), !_infiniteTimeWindow && _buffer.push(_timestampProvider.now() + _windowTime)), this._trimBuffer(), super.next(value);
  }
  _subscribe(subscriber) {
    this._throwIfClosed(), this._trimBuffer();
    let subscription = this._innerSubscribe(subscriber), { _infiniteTimeWindow, _buffer } = this, copy = _buffer.slice();
    for (let i = 0; i < copy.length && !subscriber.closed; i += _infiniteTimeWindow ? 1 : 2) subscriber.next(copy[i]);
    return this._checkFinalizedStatuses(subscriber), subscription;
  }
  _trimBuffer() {
    let { _bufferSize, _timestampProvider, _buffer, _infiniteTimeWindow } = this, adjustedBufferSize = (_infiniteTimeWindow ? 1 : 2) * _bufferSize;
    if (_bufferSize < 1 / 0 && adjustedBufferSize < _buffer.length && _buffer.splice(0, _buffer.length - adjustedBufferSize), !_infiniteTimeWindow) {
      let now = _timestampProvider.now(), last3 = 0;
      for (let i = 1; i < _buffer.length && _buffer[i] <= now; i += 2) last3 = i;
      last3 && _buffer.splice(0, last3 + 1);
    }
  }
};
var Action = class extends Subscription {
  constructor(scheduler, work) {
    super();
  }
  schedule(state, delay = 0) {
    return this;
  }
};
var intervalProvider = { setInterval(handler, timeout, ...args) {
  let { delegate } = intervalProvider;
  return delegate?.setInterval ? delegate.setInterval(handler, timeout, ...args) : setInterval(handler, timeout, ...args);
}, clearInterval(handle) {
  let { delegate } = intervalProvider;
  return (delegate?.clearInterval || clearInterval)(handle);
}, delegate: void 0 };
var AsyncAction = class extends Action {
  constructor(scheduler, work) {
    super(scheduler, work), this.scheduler = scheduler, this.work = work, this.pending = false;
  }
  schedule(state, delay = 0) {
    var _a;
    if (this.closed) return this;
    this.state = state;
    let id = this.id, scheduler = this.scheduler;
    return id != null && (this.id = this.recycleAsyncId(scheduler, id, delay)), this.pending = true, this.delay = delay, this.id = (_a = this.id) !== null && _a !== void 0 ? _a : this.requestAsyncId(scheduler, this.id, delay), this;
  }
  requestAsyncId(scheduler, _id, delay = 0) {
    return intervalProvider.setInterval(scheduler.flush.bind(scheduler, this), delay);
  }
  recycleAsyncId(_scheduler, id, delay = 0) {
    if (delay != null && this.delay === delay && this.pending === false) return id;
    id != null && intervalProvider.clearInterval(id);
  }
  execute(state, delay) {
    if (this.closed) return new Error("executing a cancelled action");
    this.pending = false;
    let error = this._execute(state, delay);
    if (error) return error;
    this.pending === false && this.id != null && (this.id = this.recycleAsyncId(this.scheduler, this.id, null));
  }
  _execute(state, _delay) {
    let errored = false, errorValue;
    try {
      this.work(state);
    } catch (e) {
      errored = true, errorValue = e || new Error("Scheduled action threw falsy error");
    }
    if (errored) return this.unsubscribe(), errorValue;
  }
  unsubscribe() {
    if (!this.closed) {
      let { id, scheduler } = this, { actions } = scheduler;
      this.work = this.state = this.scheduler = null, this.pending = false, arrRemove(actions, this), id != null && (this.id = this.recycleAsyncId(scheduler, id, null)), this.delay = null, super.unsubscribe();
    }
  }
};
var Scheduler = class _Scheduler {
  constructor(schedulerActionCtor, now = _Scheduler.now) {
    this.schedulerActionCtor = schedulerActionCtor, this.now = now;
  }
  schedule(work, delay = 0, state) {
    return new this.schedulerActionCtor(this, work).schedule(state, delay);
  }
};
Scheduler.now = dateTimestampProvider.now;
var AsyncScheduler = class extends Scheduler {
  constructor(SchedulerAction, now = Scheduler.now) {
    super(SchedulerAction, now), this.actions = [], this._active = false;
  }
  flush(action) {
    let { actions } = this;
    if (this._active) {
      actions.push(action);
      return;
    }
    let error;
    this._active = true;
    do
      if (error = action.execute(action.state, action.delay)) break;
    while (action = actions.shift());
    if (this._active = false, error) {
      for (; action = actions.shift(); ) action.unsubscribe();
      throw error;
    }
  }
};
var asyncScheduler = new AsyncScheduler(AsyncAction), async = asyncScheduler;
var EMPTY = new Observable((subscriber) => subscriber.complete());
function isScheduler(value) {
  return value && isFunction(value.schedule);
}
function last(arr) {
  return arr[arr.length - 1];
}
function popResultSelector(args) {
  return isFunction(last(args)) ? args.pop() : void 0;
}
function popScheduler(args) {
  return isScheduler(last(args)) ? args.pop() : void 0;
}
function popNumber(args, defaultValue) {
  return typeof last(args) == "number" ? args.pop() : defaultValue;
}
function __awaiter(thisArg, _arguments, P, generator) {
  function adopt(value) {
    return value instanceof P ? value : new P(function(resolve) {
      resolve(value);
    });
  }
  return new (P || (P = Promise))(function(resolve, reject) {
    function fulfilled(value) {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    }
    function rejected(value) {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    }
    function step(result) {
      result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
    }
    step((generator = generator.apply(thisArg, _arguments || [])).next());
  });
}
function __values(o) {
  var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
  if (m) return m.call(o);
  if (o && typeof o.length == "number") return { next: function() {
    return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
  } };
  throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
}
function __await(v) {
  return this instanceof __await ? (this.v = v, this) : new __await(v);
}
function __asyncGenerator(thisArg, _arguments, generator) {
  if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
  var g = generator.apply(thisArg, _arguments || []), i, q = [];
  return i = Object.create((typeof AsyncIterator == "function" ? AsyncIterator : Object).prototype), verb("next"), verb("throw"), verb("return", awaitReturn), i[Symbol.asyncIterator] = function() {
    return this;
  }, i;
  function awaitReturn(f) {
    return function(v) {
      return Promise.resolve(v).then(f, reject);
    };
  }
  function verb(n, f) {
    g[n] && (i[n] = function(v) {
      return new Promise(function(a, b) {
        q.push([n, v, a, b]) > 1 || resume(n, v);
      });
    }, f && (i[n] = f(i[n])));
  }
  function resume(n, v) {
    try {
      step(g[n](v));
    } catch (e) {
      settle(q[0][3], e);
    }
  }
  function step(r) {
    r.value instanceof __await ? Promise.resolve(r.value.v).then(fulfill, reject) : settle(q[0][2], r);
  }
  function fulfill(value) {
    resume("next", value);
  }
  function reject(value) {
    resume("throw", value);
  }
  function settle(f, v) {
    f(v), q.shift(), q.length && resume(q[0][0], q[0][1]);
  }
}
function __asyncValues(o) {
  if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
  var m = o[Symbol.asyncIterator], i;
  return m ? m.call(o) : (o = typeof __values == "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function() {
    return this;
  }, i);
  function verb(n) {
    i[n] = o[n] && function(v) {
      return new Promise(function(resolve, reject) {
        v = o[n](v), settle(resolve, reject, v.done, v.value);
      });
    };
  }
  function settle(resolve, reject, d, v) {
    Promise.resolve(v).then(function(v2) {
      resolve({ value: v2, done: d });
    }, reject);
  }
}
var isArrayLike = ((x) => x && typeof x.length == "number" && typeof x != "function");
function isPromise(value) {
  return isFunction(value?.then);
}
function isInteropObservable(input2) {
  return isFunction(input2[observable]);
}
function isAsyncIterable(obj) {
  return Symbol.asyncIterator && isFunction(obj?.[Symbol.asyncIterator]);
}
function createInvalidObservableTypeError(input2) {
  return new TypeError(`You provided ${input2 !== null && typeof input2 == "object" ? "an invalid object" : `'${input2}'`} where a stream was expected. You can provide an Observable, Promise, ReadableStream, Array, AsyncIterable, or Iterable.`);
}
function getSymbolIterator() {
  return typeof Symbol != "function" || !Symbol.iterator ? "@@iterator" : Symbol.iterator;
}
var iterator = getSymbolIterator();
function isIterable(input2) {
  return isFunction(input2?.[iterator]);
}
function readableStreamLikeToAsyncGenerator(readableStream) {
  return __asyncGenerator(this, arguments, function* () {
    let reader = readableStream.getReader();
    try {
      for (; ; ) {
        let { value, done } = yield __await(reader.read());
        if (done) return yield __await(void 0);
        yield yield __await(value);
      }
    } finally {
      reader.releaseLock();
    }
  });
}
function isReadableStreamLike(obj) {
  return isFunction(obj?.getReader);
}
function innerFrom(input2) {
  if (input2 instanceof Observable) return input2;
  if (input2 != null) {
    if (isInteropObservable(input2)) return fromInteropObservable(input2);
    if (isArrayLike(input2)) return fromArrayLike(input2);
    if (isPromise(input2)) return fromPromise(input2);
    if (isAsyncIterable(input2)) return fromAsyncIterable(input2);
    if (isIterable(input2)) return fromIterable(input2);
    if (isReadableStreamLike(input2)) return fromReadableStreamLike(input2);
  }
  throw createInvalidObservableTypeError(input2);
}
function fromInteropObservable(obj) {
  return new Observable((subscriber) => {
    let obs = obj[observable]();
    if (isFunction(obs.subscribe)) return obs.subscribe(subscriber);
    throw new TypeError("Provided object does not correctly implement Symbol.observable");
  });
}
function fromArrayLike(array) {
  return new Observable((subscriber) => {
    for (let i = 0; i < array.length && !subscriber.closed; i++) subscriber.next(array[i]);
    subscriber.complete();
  });
}
function fromPromise(promise) {
  return new Observable((subscriber) => {
    promise.then((value) => {
      subscriber.closed || (subscriber.next(value), subscriber.complete());
    }, (err) => subscriber.error(err)).then(null, reportUnhandledError);
  });
}
function fromIterable(iterable) {
  return new Observable((subscriber) => {
    for (let value of iterable) if (subscriber.next(value), subscriber.closed) return;
    subscriber.complete();
  });
}
function fromAsyncIterable(asyncIterable) {
  return new Observable((subscriber) => {
    process(asyncIterable, subscriber).catch((err) => subscriber.error(err));
  });
}
function fromReadableStreamLike(readableStream) {
  return fromAsyncIterable(readableStreamLikeToAsyncGenerator(readableStream));
}
function process(asyncIterable, subscriber) {
  var asyncIterable_1, asyncIterable_1_1, e_1, _a;
  return __awaiter(this, void 0, void 0, function* () {
    try {
      for (asyncIterable_1 = __asyncValues(asyncIterable); asyncIterable_1_1 = yield asyncIterable_1.next(), !asyncIterable_1_1.done; ) {
        let value = asyncIterable_1_1.value;
        if (subscriber.next(value), subscriber.closed) return;
      }
    } catch (e_1_1) {
      e_1 = { error: e_1_1 };
    } finally {
      try {
        asyncIterable_1_1 && !asyncIterable_1_1.done && (_a = asyncIterable_1.return) && (yield _a.call(asyncIterable_1));
      } finally {
        if (e_1) throw e_1.error;
      }
    }
    subscriber.complete();
  });
}
function executeSchedule(parentSubscription, scheduler, work, delay = 0, repeat = false) {
  let scheduleSubscription = scheduler.schedule(function() {
    work(), repeat ? parentSubscription.add(this.schedule(null, delay)) : this.unsubscribe();
  }, delay);
  if (parentSubscription.add(scheduleSubscription), !repeat) return scheduleSubscription;
}
function observeOn(scheduler, delay = 0) {
  return operate((source, subscriber) => {
    source.subscribe(createOperatorSubscriber(subscriber, (value) => executeSchedule(subscriber, scheduler, () => subscriber.next(value), delay), () => executeSchedule(subscriber, scheduler, () => subscriber.complete(), delay), (err) => executeSchedule(subscriber, scheduler, () => subscriber.error(err), delay)));
  });
}
function subscribeOn(scheduler, delay = 0) {
  return operate((source, subscriber) => {
    subscriber.add(scheduler.schedule(() => source.subscribe(subscriber), delay));
  });
}
function scheduleObservable(input2, scheduler) {
  return innerFrom(input2).pipe(subscribeOn(scheduler), observeOn(scheduler));
}
function schedulePromise(input2, scheduler) {
  return innerFrom(input2).pipe(subscribeOn(scheduler), observeOn(scheduler));
}
function scheduleArray(input2, scheduler) {
  return new Observable((subscriber) => {
    let i = 0;
    return scheduler.schedule(function() {
      i === input2.length ? subscriber.complete() : (subscriber.next(input2[i++]), subscriber.closed || this.schedule());
    });
  });
}
function scheduleIterable(input2, scheduler) {
  return new Observable((subscriber) => {
    let iterator2;
    return executeSchedule(subscriber, scheduler, () => {
      iterator2 = input2[iterator](), executeSchedule(subscriber, scheduler, () => {
        let value, done;
        try {
          ({ value, done } = iterator2.next());
        } catch (err) {
          subscriber.error(err);
          return;
        }
        done ? subscriber.complete() : subscriber.next(value);
      }, 0, true);
    }), () => isFunction(iterator2?.return) && iterator2.return();
  });
}
function scheduleAsyncIterable(input2, scheduler) {
  if (!input2) throw new Error("Iterable cannot be null");
  return new Observable((subscriber) => {
    executeSchedule(subscriber, scheduler, () => {
      let iterator2 = input2[Symbol.asyncIterator]();
      executeSchedule(subscriber, scheduler, () => {
        iterator2.next().then((result) => {
          result.done ? subscriber.complete() : subscriber.next(result.value);
        });
      }, 0, true);
    });
  });
}
function scheduleReadableStreamLike(input2, scheduler) {
  return scheduleAsyncIterable(readableStreamLikeToAsyncGenerator(input2), scheduler);
}
function scheduled(input2, scheduler) {
  if (input2 != null) {
    if (isInteropObservable(input2)) return scheduleObservable(input2, scheduler);
    if (isArrayLike(input2)) return scheduleArray(input2, scheduler);
    if (isPromise(input2)) return schedulePromise(input2, scheduler);
    if (isAsyncIterable(input2)) return scheduleAsyncIterable(input2, scheduler);
    if (isIterable(input2)) return scheduleIterable(input2, scheduler);
    if (isReadableStreamLike(input2)) return scheduleReadableStreamLike(input2, scheduler);
  }
  throw createInvalidObservableTypeError(input2);
}
function from(input2, scheduler) {
  return scheduler ? scheduled(input2, scheduler) : innerFrom(input2);
}
function of(...args) {
  let scheduler = popScheduler(args);
  return from(args, scheduler);
}
function throwError(errorOrErrorFactory, scheduler) {
  let errorFactory = isFunction(errorOrErrorFactory) ? errorOrErrorFactory : () => errorOrErrorFactory, init = (subscriber) => subscriber.error(errorFactory());
  return new Observable(scheduler ? (subscriber) => scheduler.schedule(init, 0, subscriber) : init);
}
function isObservable(obj) {
  return !!obj && (obj instanceof Observable || isFunction(obj.lift) && isFunction(obj.subscribe));
}
var EmptyError = createErrorClass((_super) => function() {
  _super(this), this.name = "EmptyError", this.message = "no elements in sequence";
});
function isValidDate(value) {
  return value instanceof Date && !isNaN(value);
}
function map(project, thisArg) {
  return operate((source, subscriber) => {
    let index = 0;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      subscriber.next(project.call(thisArg, value, index++));
    }));
  });
}
var { isArray } = Array;
function callOrApply(fn, args) {
  return isArray(args) ? fn(...args) : fn(args);
}
function mapOneOrManyArgs(fn) {
  return map((args) => callOrApply(fn, args));
}
var { isArray: isArray2 } = Array, { getPrototypeOf, prototype: objectProto, keys: getKeys } = Object;
function argsArgArrayOrObject(args) {
  if (args.length === 1) {
    let first2 = args[0];
    if (isArray2(first2)) return { args: first2, keys: null };
    if (isPOJO(first2)) {
      let keys = getKeys(first2);
      return { args: keys.map((key) => first2[key]), keys };
    }
  }
  return { args, keys: null };
}
function isPOJO(obj) {
  return obj && typeof obj == "object" && getPrototypeOf(obj) === objectProto;
}
function createObject(keys, values) {
  return keys.reduce((result, key, i) => (result[key] = values[i], result), {});
}
function combineLatest(...args) {
  let scheduler = popScheduler(args), resultSelector = popResultSelector(args), { args: observables, keys } = argsArgArrayOrObject(args);
  if (observables.length === 0) return from([], scheduler);
  let result = new Observable(combineLatestInit(observables, scheduler, keys ? (values) => createObject(keys, values) : identity));
  return resultSelector ? result.pipe(mapOneOrManyArgs(resultSelector)) : result;
}
function combineLatestInit(observables, scheduler, valueTransform = identity) {
  return (subscriber) => {
    maybeSchedule(scheduler, () => {
      let { length } = observables, values = new Array(length), active = length, remainingFirstValues = length;
      for (let i = 0; i < length; i++) maybeSchedule(scheduler, () => {
        let source = from(observables[i], scheduler), hasFirstValue = false;
        source.subscribe(createOperatorSubscriber(subscriber, (value) => {
          values[i] = value, hasFirstValue || (hasFirstValue = true, remainingFirstValues--), remainingFirstValues || subscriber.next(valueTransform(values.slice()));
        }, () => {
          --active || subscriber.complete();
        }));
      }, subscriber);
    }, subscriber);
  };
}
function maybeSchedule(scheduler, execute, subscription) {
  scheduler ? executeSchedule(subscription, scheduler, execute) : execute();
}
function mergeInternals(source, subscriber, project, concurrent, onBeforeNext, expand, innerSubScheduler, additionalFinalizer) {
  let buffer = [], active = 0, index = 0, isComplete = false, checkComplete = () => {
    isComplete && !buffer.length && !active && subscriber.complete();
  }, outerNext = (value) => active < concurrent ? doInnerSub(value) : buffer.push(value), doInnerSub = (value) => {
    expand && subscriber.next(value), active++;
    let innerComplete = false;
    innerFrom(project(value, index++)).subscribe(createOperatorSubscriber(subscriber, (innerValue) => {
      onBeforeNext?.(innerValue), expand ? outerNext(innerValue) : subscriber.next(innerValue);
    }, () => {
      innerComplete = true;
    }, void 0, () => {
      if (innerComplete) try {
        for (active--; buffer.length && active < concurrent; ) {
          let bufferedValue = buffer.shift();
          innerSubScheduler ? executeSchedule(subscriber, innerSubScheduler, () => doInnerSub(bufferedValue)) : doInnerSub(bufferedValue);
        }
        checkComplete();
      } catch (err) {
        subscriber.error(err);
      }
    }));
  };
  return source.subscribe(createOperatorSubscriber(subscriber, outerNext, () => {
    isComplete = true, checkComplete();
  })), () => {
    additionalFinalizer?.();
  };
}
function mergeMap(project, resultSelector, concurrent = 1 / 0) {
  return isFunction(resultSelector) ? mergeMap((a, i) => map((b, ii) => resultSelector(a, b, i, ii))(innerFrom(project(a, i))), concurrent) : (typeof resultSelector == "number" && (concurrent = resultSelector), operate((source, subscriber) => mergeInternals(source, subscriber, project, concurrent)));
}
function mergeAll(concurrent = 1 / 0) {
  return mergeMap(identity, concurrent);
}
function concatAll() {
  return mergeAll(1);
}
function concat(...args) {
  return concatAll()(from(args, popScheduler(args)));
}
function defer(observableFactory) {
  return new Observable((subscriber) => {
    innerFrom(observableFactory()).subscribe(subscriber);
  });
}
function timer(dueTime = 0, intervalOrScheduler, scheduler = async) {
  let intervalDuration = -1;
  return intervalOrScheduler != null && (isScheduler(intervalOrScheduler) ? scheduler = intervalOrScheduler : intervalDuration = intervalOrScheduler), new Observable((subscriber) => {
    let due = isValidDate(dueTime) ? +dueTime - scheduler.now() : dueTime;
    due < 0 && (due = 0);
    let n = 0;
    return scheduler.schedule(function() {
      subscriber.closed || (subscriber.next(n++), 0 <= intervalDuration ? this.schedule(void 0, intervalDuration) : subscriber.complete());
    }, due);
  });
}
function merge(...args) {
  let scheduler = popScheduler(args), concurrent = popNumber(args, 1 / 0), sources = args;
  return sources.length ? sources.length === 1 ? innerFrom(sources[0]) : mergeAll(concurrent)(from(sources, scheduler)) : EMPTY;
}
function filter(predicate, thisArg) {
  return operate((source, subscriber) => {
    let index = 0;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => predicate.call(thisArg, value, index++) && subscriber.next(value)));
  });
}
function audit(durationSelector) {
  return operate((source, subscriber) => {
    let hasValue = false, lastValue = null, durationSubscriber = null, isComplete = false, endDuration = () => {
      if (durationSubscriber?.unsubscribe(), durationSubscriber = null, hasValue) {
        hasValue = false;
        let value = lastValue;
        lastValue = null, subscriber.next(value);
      }
      isComplete && subscriber.complete();
    }, cleanupDuration = () => {
      durationSubscriber = null, isComplete && subscriber.complete();
    };
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      hasValue = true, lastValue = value, durationSubscriber || innerFrom(durationSelector(value)).subscribe(durationSubscriber = createOperatorSubscriber(subscriber, endDuration, cleanupDuration));
    }, () => {
      isComplete = true, (!hasValue || !durationSubscriber || durationSubscriber.closed) && subscriber.complete();
    }));
  });
}
function auditTime(duration, scheduler = asyncScheduler) {
  return audit(() => timer(duration, scheduler));
}
function catchError(selector) {
  return operate((source, subscriber) => {
    let innerSub = null, syncUnsub = false, handledResult;
    innerSub = source.subscribe(createOperatorSubscriber(subscriber, void 0, void 0, (err) => {
      handledResult = innerFrom(selector(err, catchError(selector)(source))), innerSub ? (innerSub.unsubscribe(), innerSub = null, handledResult.subscribe(subscriber)) : syncUnsub = true;
    })), syncUnsub && (innerSub.unsubscribe(), innerSub = null, handledResult.subscribe(subscriber));
  });
}
function concatMap(project, resultSelector) {
  return isFunction(resultSelector) ? mergeMap(project, resultSelector, 1) : mergeMap(project, 1);
}
function defaultIfEmpty(defaultValue) {
  return operate((source, subscriber) => {
    let hasValue = false;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      hasValue = true, subscriber.next(value);
    }, () => {
      hasValue || subscriber.next(defaultValue), subscriber.complete();
    }));
  });
}
function take(count) {
  return count <= 0 ? () => EMPTY : operate((source, subscriber) => {
    let seen = 0;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      ++seen <= count && (subscriber.next(value), count <= seen && subscriber.complete());
    }));
  });
}
function distinctUntilChanged(comparator, keySelector = identity) {
  return comparator = comparator ?? defaultCompare, operate((source, subscriber) => {
    let previousKey, first2 = true;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      let currentKey = keySelector(value);
      (first2 || !comparator(previousKey, currentKey)) && (first2 = false, previousKey = currentKey, subscriber.next(value));
    }));
  });
}
function defaultCompare(a, b) {
  return a === b;
}
function throwIfEmpty(errorFactory = defaultErrorFactory) {
  return operate((source, subscriber) => {
    let hasValue = false;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      hasValue = true, subscriber.next(value);
    }, () => hasValue ? subscriber.complete() : subscriber.error(errorFactory())));
  });
}
function defaultErrorFactory() {
  return new EmptyError();
}
function finalize(callback) {
  return operate((source, subscriber) => {
    try {
      source.subscribe(subscriber);
    } finally {
      subscriber.add(callback);
    }
  });
}
function first(predicate, defaultValue) {
  let hasDefaultValue = arguments.length >= 2;
  return (source) => source.pipe(predicate ? filter((v, i) => predicate(v, i, source)) : identity, take(1), hasDefaultValue ? defaultIfEmpty(defaultValue) : throwIfEmpty(() => new EmptyError()));
}
function takeLast(count) {
  return count <= 0 ? () => EMPTY : operate((source, subscriber) => {
    let buffer = [];
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      buffer.push(value), count < buffer.length && buffer.shift();
    }, () => {
      for (let value of buffer) subscriber.next(value);
      subscriber.complete();
    }, void 0, () => {
      buffer = null;
    }));
  });
}
function skip(count) {
  return filter((_, index) => count <= index);
}
function startWith(...values) {
  let scheduler = popScheduler(values);
  return operate((source, subscriber) => {
    (scheduler ? concat(values, source, scheduler) : concat(values, source)).subscribe(subscriber);
  });
}
function switchMap(project, resultSelector) {
  return operate((source, subscriber) => {
    let innerSubscriber = null, index = 0, isComplete = false, checkComplete = () => isComplete && !innerSubscriber && subscriber.complete();
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      innerSubscriber?.unsubscribe();
      let innerIndex = 0, outerIndex = index++;
      innerFrom(project(value, outerIndex)).subscribe(innerSubscriber = createOperatorSubscriber(subscriber, (innerValue) => subscriber.next(resultSelector ? resultSelector(value, innerValue, outerIndex, innerIndex++) : innerValue), () => {
        innerSubscriber = null, checkComplete();
      }));
    }, () => {
      isComplete = true, checkComplete();
    }));
  });
}
function takeUntil(notifier) {
  return operate((source, subscriber) => {
    innerFrom(notifier).subscribe(createOperatorSubscriber(subscriber, () => subscriber.complete(), noop)), !subscriber.closed && source.subscribe(subscriber);
  });
}
function tap(observerOrNext, error, complete) {
  let tapObserver = isFunction(observerOrNext) || error || complete ? { next: observerOrNext, error, complete } : observerOrNext;
  return tapObserver ? operate((source, subscriber) => {
    var _a;
    (_a = tapObserver.subscribe) === null || _a === void 0 || _a.call(tapObserver);
    let isUnsub = true;
    source.subscribe(createOperatorSubscriber(subscriber, (value) => {
      var _a2;
      (_a2 = tapObserver.next) === null || _a2 === void 0 || _a2.call(tapObserver, value), subscriber.next(value);
    }, () => {
      var _a2;
      isUnsub = false, (_a2 = tapObserver.complete) === null || _a2 === void 0 || _a2.call(tapObserver), subscriber.complete();
    }, (err) => {
      var _a2;
      isUnsub = false, (_a2 = tapObserver.error) === null || _a2 === void 0 || _a2.call(tapObserver, err), subscriber.error(err);
    }, () => {
      var _a2, _b;
      isUnsub && ((_a2 = tapObserver.unsubscribe) === null || _a2 === void 0 || _a2.call(tapObserver)), (_b = tapObserver.finalize) === null || _b === void 0 || _b.call(tapObserver);
    }));
  }) : identity;
}
var XSS_SECURITY_URL = "https://angular.dev/best-practices/security#preventing-cross-site-scripting-xss", RuntimeError = class extends Error {
  code;
  constructor(code, message) {
    super(formatRuntimeError(code, message)), this.code = code;
  }
};
function formatRuntimeErrorCode(code) {
  return `NG0${Math.abs(code)}`;
}
function formatRuntimeError(code, message) {
  return `${formatRuntimeErrorCode(code)}${message ? ": " + message : ""}`;
}
function getClosureSafeProperty(objWithPropertyToExtract) {
  for (let key in objWithPropertyToExtract) if (objWithPropertyToExtract[key] === getClosureSafeProperty) return key;
  throw Error("");
}
function fillProperties(target, source) {
  for (let key in source) Object.hasOwn(source, key) && !Object.hasOwn(target, key) && (target[key] = source[key]);
}
function stringify(token) {
  if (typeof token == "string") return token;
  if (Array.isArray(token)) return `[${token.map(stringify).join(", ")}]`;
  if (token == null) return "" + token;
  let name = token.overriddenName || token.name;
  if (name) return `${name}`;
  let result = token.toString();
  if (result == null) return "" + result;
  let newLineIndex = result.indexOf(`
`);
  return newLineIndex >= 0 ? result.slice(0, newLineIndex) : result;
}
function concatStringsWithSpace(before, after) {
  return before ? after ? `${before} ${after}` : before : after || "";
}
var __forward_ref__ = getClosureSafeProperty({ __forward_ref__: getClosureSafeProperty });
function forwardRef(forwardRefFn) {
  return forwardRefFn.__forward_ref__ = forwardRef, forwardRefFn;
}
function resolveForwardRef(type) {
  return isForwardRef(type) ? type() : type;
}
function isForwardRef(fn) {
  return typeof fn == "function" && Object.hasOwn(fn, __forward_ref__) && fn.__forward_ref__ === forwardRef;
}
function \u0275\u0275defineInjectable(opts) {
  return { token: opts.token, providedIn: opts.providedIn || null, factory: opts.factory, value: void 0 };
}
function getInjectableDef(type) {
  return getOwnDefinition(type, NG_PROV_DEF);
}
function isInjectable(type) {
  return getInjectableDef(type) !== null;
}
function getOwnDefinition(type, field) {
  return Object.hasOwn(type, field) && type[field] || null;
}
function getInheritedInjectableDef(type) {
  let def = type?.[NG_PROV_DEF] ?? null;
  return def || null;
}
function getInjectorDef(type) {
  return type && Object.hasOwn(type, NG_INJ_DEF) ? type[NG_INJ_DEF] : null;
}
var NG_PROV_DEF = getClosureSafeProperty({ \u0275prov: getClosureSafeProperty }), NG_INJ_DEF = getClosureSafeProperty({ \u0275inj: getClosureSafeProperty }), InjectionToken = class {
  _desc;
  ngMetadataName = "InjectionToken";
  \u0275prov;
  constructor(_desc, options) {
    this._desc = _desc, this.\u0275prov = void 0, typeof options == "number" ? this.__NG_ELEMENT_ID__ = options : options !== void 0 && (this.\u0275prov = \u0275\u0275defineInjectable({ token: this, providedIn: options.providedIn || "root", factory: options.factory }));
  }
  get multi() {
    return this;
  }
  toString() {
    return `InjectionToken ${this._desc}`;
  }
};
function isEnvironmentProviders(value) {
  return value && !!value.\u0275providers;
}
var NG_COMP_DEF = getClosureSafeProperty({ \u0275cmp: getClosureSafeProperty }), NG_DIR_DEF = getClosureSafeProperty({ \u0275dir: getClosureSafeProperty }), NG_PIPE_DEF = getClosureSafeProperty({ \u0275pipe: getClosureSafeProperty }), NG_MOD_DEF = getClosureSafeProperty({ \u0275mod: getClosureSafeProperty }), NG_FACTORY_DEF = getClosureSafeProperty({ \u0275fac: getClosureSafeProperty }), NG_ELEMENT_ID = getClosureSafeProperty({ __NG_ELEMENT_ID__: getClosureSafeProperty }), NG_ENV_ID = getClosureSafeProperty({ __NG_ENV_ID__: getClosureSafeProperty });
function getNgModuleDef(type) {
  return assertTypeDefined(type, "@NgModule"), type[NG_MOD_DEF] || null;
}
function getComponentDef(type) {
  return assertTypeDefined(type, "@Component"), type[NG_COMP_DEF] || null;
}
function getDirectiveDef(type) {
  return assertTypeDefined(type, "@Directive"), type[NG_DIR_DEF] || null;
}
function getPipeDef(type) {
  return assertTypeDefined(type, "@Pipe"), type[NG_PIPE_DEF] || null;
}
function assertTypeDefined(type, symbolType) {
  if (type == null) throw new RuntimeError(-919, false);
}
function renderStringify(value) {
  return typeof value == "string" ? value : value == null ? "" : String(value);
}
var NG_RUNTIME_ERROR_CODE = getClosureSafeProperty({ ngErrorCode: getClosureSafeProperty }), NG_RUNTIME_ERROR_MESSAGE = getClosureSafeProperty({ ngErrorMessage: getClosureSafeProperty }), NG_TOKEN_PATH = getClosureSafeProperty({ ngTokenPath: getClosureSafeProperty });
function cyclicDependencyError(token, path) {
  return createRuntimeError("", -200, path);
}
function throwProviderNotFoundError(token, injectorName) {
  throw new RuntimeError(-201, false);
}
function createRuntimeError(message, code, path) {
  let error = new RuntimeError(code, message);
  return error[NG_RUNTIME_ERROR_CODE] = code, error[NG_RUNTIME_ERROR_MESSAGE] = message, path && (error[NG_TOKEN_PATH] = path), error;
}
function getRuntimeErrorCode(error) {
  return error[NG_RUNTIME_ERROR_CODE];
}
var _injectImplementation;
function getInjectImplementation() {
  return _injectImplementation;
}
function setInjectImplementation(impl) {
  let previous = _injectImplementation;
  return _injectImplementation = impl, previous;
}
function injectRootLimpMode(token, notFoundValue, flags) {
  let injectableDef = getInjectableDef(token);
  if (injectableDef && injectableDef.providedIn == "root") return injectableDef.value === void 0 ? injectableDef.value = injectableDef.factory() : injectableDef.value;
  if (flags & 8) return null;
  if (notFoundValue !== void 0) return notFoundValue;
  throwProviderNotFoundError(token, "");
}
var _global = globalThis;
var _THROW_IF_NOT_FOUND = {}, THROW_IF_NOT_FOUND = _THROW_IF_NOT_FOUND, DI_DECORATOR_FLAG = "__NG_DI_FLAG__", RetrievingInjector = class {
  injector;
  constructor(injector) {
    this.injector = injector;
  }
  retrieve(token, options) {
    let flags = convertToBitFlags(options) || 0;
    try {
      return this.injector.get(token, flags & 8 ? null : THROW_IF_NOT_FOUND, flags);
    } catch (e) {
      if (isNotFound(e)) return e;
      throw e;
    }
  }
};
function injectInjectorOnly(token, flags = 0) {
  let currentInjector = getCurrentInjector();
  if (currentInjector === void 0) throw new RuntimeError(-203, false);
  if (currentInjector === null) return injectRootLimpMode(token, void 0, flags);
  {
    let options = convertToInjectOptions(flags), value = currentInjector.retrieve(token, options);
    if (isNotFound(value)) {
      if (options.optional) return null;
      throw value;
    }
    return value;
  }
}
function \u0275\u0275inject(token, flags = 0) {
  return (getInjectImplementation() || injectInjectorOnly)(resolveForwardRef(token), flags);
}
function inject2(token, options) {
  return \u0275\u0275inject(token, convertToBitFlags(options));
}
function convertToBitFlags(flags) {
  return typeof flags > "u" || typeof flags == "number" ? flags : 0 | (flags.optional && 8) | (flags.host && 1) | (flags.self && 2) | (flags.skipSelf && 4);
}
function convertToInjectOptions(flags) {
  return { optional: !!(flags & 8), host: !!(flags & 1), self: !!(flags & 2), skipSelf: !!(flags & 4) };
}
function injectArgs(types) {
  let args = [];
  for (let i = 0; i < types.length; i++) {
    let arg = resolveForwardRef(types[i]);
    if (Array.isArray(arg)) {
      if (arg.length === 0) throw new RuntimeError(900, false);
      let type, flags = 0;
      for (let j = 0; j < arg.length; j++) {
        let meta = arg[j], flag = getInjectFlag(meta);
        typeof flag == "number" ? flag === -1 ? type = meta.token : flags |= flag : type = meta;
      }
      args.push(\u0275\u0275inject(type, flags));
    } else args.push(\u0275\u0275inject(arg));
  }
  return args;
}
function getInjectFlag(token) {
  return token[DI_DECORATOR_FLAG];
}
function getFactoryDef(type, throwNotFound) {
  let hasFactoryDef = Object.hasOwn(type, NG_FACTORY_DEF);
  return hasFactoryDef ? type[NG_FACTORY_DEF] : null;
}
function arrayEquals(a, b, identityAccessor) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    let valueA = a[i], valueB = b[i];
    if (identityAccessor && (valueA = identityAccessor(valueA), valueB = identityAccessor(valueB)), valueB !== valueA) return false;
  }
  return true;
}
function flatten(list) {
  return list.flat(Number.POSITIVE_INFINITY);
}
function deepForEach(input2, fn) {
  input2.forEach((value) => Array.isArray(value) ? deepForEach(value, fn) : fn(value));
}
function addToArray(arr, index, value) {
  index >= arr.length ? arr.push(value) : arr.splice(index, 0, value);
}
function removeFromArray(arr, index) {
  return index >= arr.length - 1 ? arr.pop() : arr.splice(index, 1)[0];
}
function newArray(size, value) {
  let list = [];
  for (let i = 0; i < size; i++) list.push(value);
  return list;
}
function arrayInsert2(array, index, value1, value2) {
  let end = array.length;
  if (end == index) array.push(value1, value2);
  else if (end === 1) array.push(value2, array[0]), array[0] = value1;
  else {
    for (end--, array.push(array[end - 1], array[end]); end > index; ) {
      let previousEnd = end - 2;
      array[end] = array[previousEnd], end--;
    }
    array[index] = value1, array[index + 1] = value2;
  }
}
function keyValueArraySet(keyValueArray, key, value) {
  let index = keyValueArrayIndexOf(keyValueArray, key);
  return index >= 0 ? keyValueArray[index | 1] = value : (index = ~index, arrayInsert2(keyValueArray, index, key, value)), index;
}
function keyValueArrayGet(keyValueArray, key) {
  let index = keyValueArrayIndexOf(keyValueArray, key);
  if (index >= 0) return keyValueArray[index | 1];
}
function keyValueArrayIndexOf(keyValueArray, key) {
  return _arrayIndexOfSorted(keyValueArray, key, 1);
}
function _arrayIndexOfSorted(array, value, shift) {
  let start = 0, end = array.length >> shift;
  for (; end !== start; ) {
    let middle = start + (end - start >> 1), current = array[middle << shift];
    if (value === current) return middle << shift;
    current > value ? end = middle : start = middle + 1;
  }
  return ~(end << shift);
}
var EMPTY_OBJ = {}, EMPTY_ARRAY = [], ENVIRONMENT_INITIALIZER = new InjectionToken(""), INJECTOR$1 = new InjectionToken("", -1), INJECTOR_DEF_TYPES = new InjectionToken(""), NullInjector = class {
  get(token, notFoundValue = THROW_IF_NOT_FOUND) {
    if (notFoundValue === THROW_IF_NOT_FOUND) {
      let error = createRuntimeError("", -201);
      throw error.name = "\u0275NotFound", error;
    }
    return notFoundValue;
  }
};
function makeEnvironmentProviders(providers) {
  return { \u0275providers: providers };
}
function provideEnvironmentInitializer(initializerFn) {
  return makeEnvironmentProviders([{ provide: ENVIRONMENT_INITIALIZER, multi: true, useValue: initializerFn }]);
}
function importProvidersFrom(...sources) {
  return { \u0275providers: internalImportProvidersFrom(true, sources), \u0275fromNgModule: true };
}
function internalImportProvidersFrom(checkForStandaloneCmp, ...sources) {
  let providersOut = [], dedup = /* @__PURE__ */ new Set(), injectorTypesWithProviders, collectProviders = (provider) => {
    providersOut.push(provider);
  };
  return deepForEach(sources, (source) => {
    let internalSource = source;
    walkProviderTree(internalSource, collectProviders, [], dedup) && (injectorTypesWithProviders ||= [], injectorTypesWithProviders.push(internalSource));
  }), injectorTypesWithProviders !== void 0 && processInjectorTypesWithProviders(injectorTypesWithProviders, collectProviders), providersOut;
}
function processInjectorTypesWithProviders(typesWithProviders, visitor) {
  for (let i = 0; i < typesWithProviders.length; i++) {
    let { ngModule, providers } = typesWithProviders[i];
    deepForEachProvider(providers, (provider) => {
      visitor(provider, ngModule);
    });
  }
}
function walkProviderTree(container, visitor, parents, dedup) {
  if (container = resolveForwardRef(container), !container) return false;
  let defType = null, injDef = getInjectorDef(container), cmpDef = !injDef && getComponentDef(container);
  if (!injDef && !cmpDef) {
    let ngModule = container.ngModule;
    if (injDef = getInjectorDef(ngModule), injDef) defType = ngModule;
    else return false;
  } else {
    if (cmpDef && !cmpDef.standalone) return false;
    defType = container;
  }
  let isDuplicate = dedup.has(defType);
  if (cmpDef) {
    if (isDuplicate) return false;
    if (dedup.add(defType), cmpDef.dependencies) {
      let deps = typeof cmpDef.dependencies == "function" ? cmpDef.dependencies() : cmpDef.dependencies;
      for (let dep of deps) walkProviderTree(dep, visitor, parents, dedup);
    }
  } else if (injDef) {
    if (injDef.imports != null && !isDuplicate) {
      dedup.add(defType);
      let importTypesWithProviders;
      deepForEach(injDef.imports, (imported) => {
        walkProviderTree(imported, visitor, parents, dedup) && (importTypesWithProviders ||= [], importTypesWithProviders.push(imported));
      }), importTypesWithProviders !== void 0 && processInjectorTypesWithProviders(importTypesWithProviders, visitor);
    }
    if (!isDuplicate) {
      let factory = getFactoryDef(defType) || (() => new defType());
      visitor({ provide: defType, useFactory: factory, deps: EMPTY_ARRAY }, defType), visitor({ provide: INJECTOR_DEF_TYPES, useValue: defType, multi: true }, defType), visitor({ provide: ENVIRONMENT_INITIALIZER, useValue: () => \u0275\u0275inject(defType), multi: true }, defType);
    }
    let defProviders = injDef.providers;
    if (defProviders != null && !isDuplicate) {
      let injectorType = container;
      deepForEachProvider(defProviders, (provider) => {
        visitor(provider, injectorType);
      });
    }
  } else return false;
  return defType !== container && container.providers !== void 0;
}
function deepForEachProvider(providers, fn) {
  for (let provider of providers) isEnvironmentProviders(provider) && (provider = provider.\u0275providers), Array.isArray(provider) ? deepForEachProvider(provider, fn) : fn(provider);
}
var USE_VALUE = getClosureSafeProperty({ provide: String, useValue: getClosureSafeProperty });
function isValueProvider(value) {
  return value !== null && typeof value == "object" && USE_VALUE in value;
}
function isExistingProvider(value) {
  return !!(value && value.useExisting);
}
function isFactoryProvider(value) {
  return !!(value && value.useFactory);
}
function isTypeProvider(value) {
  return typeof value == "function";
}
function isClassProvider(value) {
  return !!value.useClass;
}
var INJECTOR_SCOPE = new InjectionToken(""), NOT_YET = {}, CIRCULAR = {}, NULL_INJECTOR;
function getNullInjector() {
  return NULL_INJECTOR === void 0 && (NULL_INJECTOR = new NullInjector()), NULL_INJECTOR;
}
var EnvironmentInjector = class {
}, R3Injector = class extends EnvironmentInjector {
  parent;
  source;
  scopes;
  records = /* @__PURE__ */ new Map();
  _ngOnDestroyHooks = /* @__PURE__ */ new Set();
  _onDestroyHooks = [];
  get destroyed() {
    return this._destroyed;
  }
  _destroyed = false;
  injectorDefTypes;
  constructor(providers, parent, source, scopes) {
    super(), this.parent = parent, this.source = source, this.scopes = scopes, forEachSingleProvider(providers, (provider) => this.processProvider(provider)), this.records.set(INJECTOR$1, makeRecord(void 0, this)), scopes.has("environment") && this.records.set(EnvironmentInjector, makeRecord(void 0, this));
    let record = this.records.get(INJECTOR_SCOPE);
    record != null && typeof record.value == "string" && this.scopes.add(record.value), this.injectorDefTypes = new Set(this.get(INJECTOR_DEF_TYPES, EMPTY_ARRAY, { self: true }));
  }
  retrieve(token, options) {
    let flags = convertToBitFlags(options) || 0;
    try {
      return this.get(token, THROW_IF_NOT_FOUND, flags);
    } catch (e) {
      if (isNotFound(e)) return e;
      throw e;
    }
  }
  destroy() {
    assertNotDestroyed(this), this._destroyed = true;
    let prevConsumer = setActiveConsumer(null);
    try {
      for (let service of this._ngOnDestroyHooks) service.ngOnDestroy();
      let onDestroyHooks = this._onDestroyHooks;
      this._onDestroyHooks = [];
      for (let hook of onDestroyHooks) hook();
    } finally {
      this.records.clear(), this._ngOnDestroyHooks.clear(), this.injectorDefTypes.clear(), setActiveConsumer(prevConsumer);
    }
  }
  onDestroy(callback) {
    return assertNotDestroyed(this), this._onDestroyHooks.push(callback), () => this.removeOnDestroy(callback);
  }
  runInContext(fn) {
    assertNotDestroyed(this);
    let previousInjector = setCurrentInjector(this), previousInjectImplementation = setInjectImplementation(void 0), prevInjectContext;
    try {
      return fn();
    } finally {
      setCurrentInjector(previousInjector), setInjectImplementation(previousInjectImplementation);
    }
  }
  get(token, notFoundValue = THROW_IF_NOT_FOUND, options) {
    if (assertNotDestroyed(this), Object.hasOwn(token, NG_ENV_ID)) return token[NG_ENV_ID](this);
    let flags = convertToBitFlags(options), prevInjectContext, previousInjector = setCurrentInjector(this), previousInjectImplementation = setInjectImplementation(void 0);
    try {
      if (!(flags & 4)) {
        let record = this.records.get(token);
        if (record === void 0) {
          let def = couldBeInjectableType(token) && getInjectableDef(token);
          def && this.injectableDefInScope(def) ? record = makeRecord(injectableDefOrInjectorDefFactory(token), NOT_YET) : record = null, this.records.set(token, record);
        }
        if (record != null) return this.hydrate(token, record, flags);
      }
      let nextInjector = flags & 2 ? getNullInjector() : this.parent;
      return notFoundValue = flags & 8 && notFoundValue === THROW_IF_NOT_FOUND ? null : notFoundValue, nextInjector.get(token, notFoundValue);
    } catch (error) {
      let errorCode = getRuntimeErrorCode(error);
      throw errorCode === -200 || errorCode === -201 ? new RuntimeError(errorCode, null) : error;
    } finally {
      setInjectImplementation(previousInjectImplementation), setCurrentInjector(previousInjector);
    }
  }
  resolveInjectorInitializers() {
    let prevConsumer = setActiveConsumer(null), previousInjector = setCurrentInjector(this), previousInjectImplementation = setInjectImplementation(void 0), prevInjectContext;
    try {
      let initializers = this.get(ENVIRONMENT_INITIALIZER, EMPTY_ARRAY, { self: true });
      for (let initializer of initializers) initializer();
    } finally {
      setCurrentInjector(previousInjector), setInjectImplementation(previousInjectImplementation), setActiveConsumer(prevConsumer);
    }
  }
  toString() {
    return "R3Injector[...]";
  }
  processProvider(provider) {
    provider = resolveForwardRef(provider);
    let token = isTypeProvider(provider) ? provider : resolveForwardRef(provider && provider.provide), record = providerToRecord(provider);
    if (!isTypeProvider(provider) && provider.multi === true) {
      let multiRecord = this.records.get(token);
      multiRecord || (multiRecord = makeRecord(void 0, NOT_YET, true), multiRecord.factory = () => injectArgs(multiRecord.multi), this.records.set(token, multiRecord)), token = provider, multiRecord.multi.push(provider);
    }
    this.records.set(token, record);
  }
  hydrate(token, record, flags) {
    let prevConsumer = setActiveConsumer(null);
    try {
      if (record.value === CIRCULAR) throw cyclicDependencyError("");
      return record.value === NOT_YET && (record.value = CIRCULAR, record.value = record.factory(void 0, flags)), typeof record.value == "object" && record.value && hasOnDestroy(record.value) && this._ngOnDestroyHooks.add(record.value), record.value;
    } finally {
      setActiveConsumer(prevConsumer);
    }
  }
  injectableDefInScope(def) {
    if (!def.providedIn) return false;
    let providedIn = resolveForwardRef(def.providedIn);
    return typeof providedIn == "string" ? providedIn === "any" || this.scopes.has(providedIn) : this.injectorDefTypes.has(providedIn);
  }
  removeOnDestroy(callback) {
    let destroyCBIdx = this._onDestroyHooks.indexOf(callback);
    destroyCBIdx !== -1 && this._onDestroyHooks.splice(destroyCBIdx, 1);
  }
};
function injectableDefOrInjectorDefFactory(token) {
  let injectableDef = getInjectableDef(token), factory = injectableDef !== null ? injectableDef.factory : getFactoryDef(token);
  if (factory !== null) return factory;
  if (token instanceof InjectionToken) throw new RuntimeError(-204, false);
  if (token instanceof Function) return getUndecoratedInjectableFactory(token);
  throw new RuntimeError(-204, false);
}
function getUndecoratedInjectableFactory(token) {
  if (token.length > 0) throw new RuntimeError(-204, false);
  let inheritedInjectableDef = getInheritedInjectableDef(token);
  return inheritedInjectableDef !== null ? () => inheritedInjectableDef.factory(token) : () => new token();
}
function providerToRecord(provider) {
  if (isValueProvider(provider)) return makeRecord(void 0, provider.useValue);
  {
    let factory = providerToFactory(provider);
    return makeRecord(factory, NOT_YET);
  }
}
function providerToFactory(provider, ngModuleType, providers) {
  let factory;
  if (isTypeProvider(provider)) {
    let unwrappedProvider = resolveForwardRef(provider);
    return getFactoryDef(unwrappedProvider) || injectableDefOrInjectorDefFactory(unwrappedProvider);
  } else if (isValueProvider(provider)) factory = () => resolveForwardRef(provider.useValue);
  else if (isFactoryProvider(provider)) factory = () => provider.useFactory(...injectArgs(provider.deps || []));
  else if (isExistingProvider(provider)) factory = (_, flags) => \u0275\u0275inject(resolveForwardRef(provider.useExisting), flags !== void 0 && flags & 8 ? 8 : void 0);
  else {
    let classRef = resolveForwardRef(provider && (provider.useClass || provider.provide));
    if (hasDeps(provider)) factory = () => new classRef(...injectArgs(provider.deps));
    else return getFactoryDef(classRef) || injectableDefOrInjectorDefFactory(classRef);
  }
  return factory;
}
function assertNotDestroyed(injector) {
  if (injector.destroyed) throw new RuntimeError(-205, false);
}
function makeRecord(factory, value, multi = false) {
  return { factory, value, multi: multi ? [] : void 0 };
}
function hasDeps(value) {
  return !!value.deps;
}
function hasOnDestroy(value) {
  return value !== null && typeof value == "object" && typeof value.ngOnDestroy == "function";
}
function couldBeInjectableType(value) {
  return typeof value == "function" || typeof value == "object" && value.ngMetadataName === "InjectionToken";
}
function forEachSingleProvider(providers, fn) {
  for (let provider of providers) Array.isArray(provider) ? forEachSingleProvider(provider, fn) : provider && isEnvironmentProviders(provider) ? forEachSingleProvider(provider.\u0275providers, fn) : fn(provider);
}
function runInInjectionContext(injector, fn) {
  let internalInjector;
  injector instanceof R3Injector ? (assertNotDestroyed(injector), internalInjector = injector) : internalInjector = new RetrievingInjector(injector);
  let prevInjectorProfilerContext, prevInjector = setCurrentInjector(internalInjector), previousInjectImplementation = setInjectImplementation(void 0);
  try {
    return fn();
  } finally {
    setCurrentInjector(prevInjector), setInjectImplementation(previousInjectImplementation);
  }
}
function isInInjectionContext() {
  return getInjectImplementation() !== void 0 || getCurrentInjector() != null;
}
var HOST = 0, TVIEW = 1, FLAGS = 2, PARENT = 3, NEXT = 4, T_HOST = 5, HYDRATION = 6, CLEANUP = 7, CONTEXT = 8, INJECTOR = 9, ENVIRONMENT = 10, RENDERER = 11, CHILD_HEAD = 12, CHILD_TAIL = 13, DECLARATION_VIEW = 14, DECLARATION_COMPONENT_VIEW = 15, DECLARATION_LCONTAINER = 16, PREORDER_HOOK_FLAGS = 17, QUERIES = 18, ID = 19, EMBEDDED_VIEW_INJECTOR = 20, ON_DESTROY_HOOKS = 21, EFFECTS_TO_SCHEDULE = 22, EFFECTS = 23, REACTIVE_TEMPLATE_CONSUMER = 24, AFTER_RENDER_SEQUENCES_TO_ADD = 25, ANIMATIONS = 26, ON_ERROR = 27, HEADER_OFFSET = 28, TYPE = 1, DEHYDRATED_VIEWS = 6, NATIVE = 7, VIEW_REFS = 8, MOVED_VIEWS = 9, CONTAINER_HEADER_OFFSET = 10;
function isLView(value) {
  return Array.isArray(value) && typeof value[TYPE] == "object";
}
function isLContainer(value) {
  return Array.isArray(value) && value[TYPE] === true;
}
function isContentQueryHost(tNode) {
  return (tNode.flags & 4) !== 0;
}
function isComponentHost(tNode) {
  return tNode.componentOffset > -1;
}
function isDirectiveHost(tNode) {
  return (tNode.flags & 1) === 1;
}
function isComponentDef(def) {
  return !!def.template;
}
function isRootView(target) {
  return (target[FLAGS] & 512) !== 0;
}
function isDestroyed(lView) {
  return (lView[FLAGS] & 256) === 256;
}
var SVG_NAMESPACE = "svg", MATH_ML_NAMESPACE = "math";
function unwrapRNode(value) {
  for (; Array.isArray(value); ) value = value[HOST];
  return value;
}
function getNativeByIndex(index, lView) {
  return unwrapRNode(lView[index]);
}
function getNativeByTNode(tNode, lView) {
  return unwrapRNode(lView[tNode.index]);
}
function getTNode(tView, index) {
  return tView.data[index];
}
function load(view, index) {
  return view[index];
}
function store(tView, lView, index, value) {
  index >= tView.data.length && (tView.data[index] = null, tView.blueprint[index] = null), lView[index] = value;
}
function getComponentLViewByIndex(nodeIndex, hostView) {
  let slotValue = hostView[nodeIndex];
  return isLView(slotValue) ? slotValue : slotValue[HOST];
}
function isCreationMode(view) {
  return (view[FLAGS] & 4) === 4;
}
function viewAttachedToChangeDetector(view) {
  return (view[FLAGS] & 128) === 128;
}
function viewAttachedToContainer(view) {
  return isLContainer(view[PARENT]);
}
function getConstant(consts, index) {
  return index == null ? null : consts[index];
}
function resetPreOrderHookFlags(lView) {
  lView[PREORDER_HOOK_FLAGS] = 0;
}
function markViewForRefresh(lView) {
  lView[FLAGS] & 1024 || (lView[FLAGS] |= 1024, viewAttachedToChangeDetector(lView) && markAncestorsForTraversal(lView));
}
function walkUpViews(nestingLevel, currentView) {
  for (; nestingLevel > 0; ) currentView = currentView[DECLARATION_VIEW], nestingLevel--;
  return currentView;
}
function requiresRefreshOrTraversal(lView) {
  return !!(lView[FLAGS] & 9216 || lView[REACTIVE_TEMPLATE_CONSUMER]?.dirty);
}
function updateAncestorTraversalFlagsOnAttach(lView) {
  lView[ENVIRONMENT].changeDetectionScheduler?.notify(8), lView[FLAGS] & 64 && (lView[FLAGS] |= 1024), requiresRefreshOrTraversal(lView) && markAncestorsForTraversal(lView);
}
function markAncestorsForTraversal(lView) {
  lView[ENVIRONMENT].changeDetectionScheduler?.notify(0);
  let parent = getLViewParent(lView);
  for (; parent !== null && !(parent[FLAGS] & 8192 || (parent[FLAGS] |= 8192, !viewAttachedToChangeDetector(parent))); ) parent = getLViewParent(parent);
}
function storeLViewOnDestroy(lView, onDestroyCallback) {
  if (isDestroyed(lView)) throw new RuntimeError(911, false);
  lView[ON_DESTROY_HOOKS] === null && (lView[ON_DESTROY_HOOKS] = []), lView[ON_DESTROY_HOOKS].push(onDestroyCallback);
}
function removeLViewOnDestroy(lView, onDestroyCallback) {
  if (lView[ON_DESTROY_HOOKS] === null) return;
  let destroyCBIdx = lView[ON_DESTROY_HOOKS].indexOf(onDestroyCallback);
  destroyCBIdx !== -1 && lView[ON_DESTROY_HOOKS].splice(destroyCBIdx, 1);
}
function getLViewParent(lView) {
  let parent = lView[PARENT];
  return isLContainer(parent) ? parent[PARENT] : parent;
}
function getOrCreateLViewCleanup(view) {
  return view[CLEANUP] ??= [];
}
function getOrCreateTViewCleanup(tView) {
  return tView.cleanup ??= [];
}
function storeCleanupWithContext(tView, lView, context3, cleanupFn) {
  let lCleanup = getOrCreateLViewCleanup(lView);
  lCleanup.push(context3), tView.firstCreatePass && getOrCreateTViewCleanup(tView).push(cleanupFn, lCleanup.length - 1);
}
var instructionState = { lFrame: createLFrame(null), bindingsEnabled: true, skipHydrationRootTNode: null };
var _isRefreshingViews = false;
function getElementDepthCount() {
  return instructionState.lFrame.elementDepthCount;
}
function increaseElementDepthCount() {
  instructionState.lFrame.elementDepthCount++;
}
function decreaseElementDepthCount() {
  instructionState.lFrame.elementDepthCount--;
}
function getBindingsEnabled() {
  return instructionState.bindingsEnabled;
}
function isInSkipHydrationBlock() {
  return instructionState.skipHydrationRootTNode !== null;
}
function isSkipHydrationRootTNode(tNode) {
  return instructionState.skipHydrationRootTNode === tNode;
}
function leaveSkipHydrationBlock() {
  instructionState.skipHydrationRootTNode = null;
}
function getLView() {
  return instructionState.lFrame.lView;
}
function getTView() {
  return instructionState.lFrame.tView;
}
function \u0275\u0275restoreView(viewToRestore) {
  return instructionState.lFrame.contextLView = viewToRestore, viewToRestore[CONTEXT];
}
function \u0275\u0275resetView(value) {
  return instructionState.lFrame.contextLView = null, value;
}
function getCurrentTNode() {
  let currentTNode = getCurrentTNodePlaceholderOk();
  for (; currentTNode !== null && currentTNode.type === 64; ) currentTNode = currentTNode.parent;
  return currentTNode;
}
function getCurrentTNodePlaceholderOk() {
  return instructionState.lFrame.currentTNode;
}
function getCurrentParentTNode() {
  let lFrame = instructionState.lFrame, currentTNode = lFrame.currentTNode;
  return lFrame.isParent ? currentTNode : currentTNode.parent;
}
function setCurrentTNode(tNode, isParent) {
  let lFrame = instructionState.lFrame;
  lFrame.currentTNode = tNode, lFrame.isParent = isParent;
}
function isCurrentTNodeParent() {
  return instructionState.lFrame.isParent;
}
function setCurrentTNodeAsNotParent() {
  instructionState.lFrame.isParent = false;
}
function isRefreshingViews() {
  return _isRefreshingViews;
}
function setIsRefreshingViews(mode) {
  let prev = _isRefreshingViews;
  return _isRefreshingViews = mode, prev;
}
function getBindingRoot() {
  let lFrame = instructionState.lFrame, index = lFrame.bindingRootIndex;
  return index === -1 && (index = lFrame.bindingRootIndex = lFrame.tView.bindingStartIndex), index;
}
function getBindingIndex() {
  return instructionState.lFrame.bindingIndex;
}
function setBindingIndex(value) {
  return instructionState.lFrame.bindingIndex = value;
}
function nextBindingIndex() {
  return instructionState.lFrame.bindingIndex++;
}
function incrementBindingIndex(count) {
  let lFrame = instructionState.lFrame, index = lFrame.bindingIndex;
  return lFrame.bindingIndex = lFrame.bindingIndex + count, index;
}
function isInI18nBlock() {
  return instructionState.lFrame.inI18n;
}
function setBindingRootForHostBindings(bindingRootIndex, currentDirectiveIndex) {
  let lFrame = instructionState.lFrame;
  lFrame.bindingIndex = lFrame.bindingRootIndex = bindingRootIndex, setCurrentDirectiveIndex(currentDirectiveIndex);
}
function getCurrentDirectiveIndex() {
  return instructionState.lFrame.currentDirectiveIndex;
}
function setCurrentDirectiveIndex(currentDirectiveIndex) {
  instructionState.lFrame.currentDirectiveIndex = currentDirectiveIndex;
}
function getCurrentDirectiveDef(tData) {
  let currentDirectiveIndex = instructionState.lFrame.currentDirectiveIndex;
  return currentDirectiveIndex === -1 ? null : tData[currentDirectiveIndex];
}
function getCurrentQueryIndex() {
  return instructionState.lFrame.currentQueryIndex;
}
function setCurrentQueryIndex(value) {
  instructionState.lFrame.currentQueryIndex = value;
}
function getDeclarationTNode(lView) {
  let tView = lView[TVIEW];
  return tView.type === 2 ? tView.declTNode : tView.type === 1 ? lView[T_HOST] : null;
}
function enterDI(lView, tNode, flags) {
  if (flags & 4) {
    let parentTNode = tNode, parentLView = lView;
    for (; parentTNode = parentTNode.parent, parentTNode === null && !(flags & 1); ) if (parentTNode = getDeclarationTNode(parentLView), parentTNode === null || (parentLView = parentLView[DECLARATION_VIEW], parentTNode.type & 10)) break;
    if (parentTNode === null) return false;
    tNode = parentTNode, lView = parentLView;
  }
  let lFrame = instructionState.lFrame = allocLFrame();
  return lFrame.currentTNode = tNode, lFrame.lView = lView, true;
}
function enterView(newView) {
  let newLFrame = allocLFrame(), tView = newView[TVIEW];
  instructionState.lFrame = newLFrame, newLFrame.currentTNode = tView.firstChild, newLFrame.lView = newView, newLFrame.tView = tView, newLFrame.contextLView = newView, newLFrame.bindingIndex = tView.bindingStartIndex, newLFrame.inI18n = false;
}
function allocLFrame() {
  let currentLFrame = instructionState.lFrame, childLFrame = currentLFrame === null ? null : currentLFrame.child;
  return childLFrame === null ? createLFrame(currentLFrame) : childLFrame;
}
function createLFrame(parent) {
  let lFrame = { currentTNode: null, isParent: true, lView: null, tView: null, selectedIndex: -1, contextLView: null, elementDepthCount: 0, currentNamespace: null, currentDirectiveIndex: -1, bindingRootIndex: -1, bindingIndex: -1, currentQueryIndex: 0, parent, child: null, inI18n: false };
  return parent !== null && (parent.child = lFrame), lFrame;
}
function leaveViewLight() {
  let oldLFrame = instructionState.lFrame;
  return instructionState.lFrame = oldLFrame.parent, oldLFrame.currentTNode = null, oldLFrame.lView = null, oldLFrame;
}
var leaveDI = leaveViewLight;
function leaveView() {
  let oldLFrame = leaveViewLight();
  oldLFrame.isParent = true, oldLFrame.tView = null, oldLFrame.selectedIndex = -1, oldLFrame.contextLView = null, oldLFrame.elementDepthCount = 0, oldLFrame.currentDirectiveIndex = -1, oldLFrame.currentNamespace = null, oldLFrame.bindingRootIndex = -1, oldLFrame.bindingIndex = -1, oldLFrame.currentQueryIndex = 0;
}
function nextContextImpl(level) {
  return (instructionState.lFrame.contextLView = walkUpViews(level, instructionState.lFrame.contextLView))[CONTEXT];
}
function getSelectedIndex() {
  return instructionState.lFrame.selectedIndex;
}
function setSelectedIndex(index) {
  instructionState.lFrame.selectedIndex = index;
}
function getSelectedTNode() {
  let lFrame = instructionState.lFrame;
  return getTNode(lFrame.tView, lFrame.selectedIndex);
}
function getNamespace() {
  return instructionState.lFrame.currentNamespace;
}
var _wasLastNodeCreated = true;
function wasLastNodeCreated() {
  return _wasLastNodeCreated;
}
function lastNodeWasCreated(flag) {
  _wasLastNodeCreated = flag;
}
function createInjector(defType, parent = null, additionalProviders = null, name) {
  let injector = createInjectorWithoutInjectorInstances(defType, parent, additionalProviders, name);
  return injector.resolveInjectorInitializers(), injector;
}
function createInjectorWithoutInjectorInstances(defType, parent = null, additionalProviders = null, name, scopes = /* @__PURE__ */ new Set()) {
  let providers = [additionalProviders || EMPTY_ARRAY, importProvidersFrom(defType)], source;
  return new R3Injector(providers, parent || getNullInjector(), source || null, scopes);
}
var Injector = class _Injector {
  static THROW_IF_NOT_FOUND = THROW_IF_NOT_FOUND;
  static NULL = new NullInjector();
  static create(options, parent) {
    if (Array.isArray(options)) return createInjector({ name: "" }, parent, options, "");
    {
      let name = options.name ?? "";
      return createInjector({ name }, options.parent, options.providers, name);
    }
  }
  static \u0275prov = \u0275\u0275defineInjectable({ token: _Injector, providedIn: "any", factory: () => \u0275\u0275inject(INJECTOR$1) });
  static __NG_ELEMENT_ID__ = -1;
}, DOCUMENT = new InjectionToken(""), DestroyRef = class {
  static __NG_ELEMENT_ID__ = injectDestroyRef;
  static __NG_ENV_ID__ = (injector) => injector;
}, NodeInjectorDestroyRef = class extends DestroyRef {
  _lView;
  constructor(_lView) {
    super(), this._lView = _lView;
  }
  get destroyed() {
    return isDestroyed(this._lView);
  }
  onDestroy(callback) {
    let lView = this._lView;
    return storeLViewOnDestroy(lView, callback), () => removeLViewOnDestroy(lView, callback);
  }
};
function injectDestroyRef() {
  return new NodeInjectorDestroyRef(getLView());
}
var SCHEDULE_IN_ROOT_ZONE_DEFAULT = false, DEBUG_TASK_TRACKER = new InjectionToken(""), PendingTasksInternal = (() => {
  class PendingTasksInternal2 {
    taskId = 0;
    pendingTasks = /* @__PURE__ */ new Set();
    destroyed = false;
    pendingTask = new BehaviorSubject(false);
    debugTaskTracker = inject2(DEBUG_TASK_TRACKER, { optional: true });
    get hasPendingTasks() {
      return this.destroyed ? false : this.pendingTask.value;
    }
    get hasPendingTasksObservable() {
      return this.destroyed ? new Observable((subscriber) => {
        subscriber.next(false), subscriber.complete();
      }) : this.pendingTask;
    }
    add() {
      !this.hasPendingTasks && !this.destroyed && this.pendingTask.next(true);
      let taskId = this.taskId++;
      return this.pendingTasks.add(taskId), this.debugTaskTracker?.add(taskId), taskId;
    }
    has(taskId) {
      return this.pendingTasks.has(taskId);
    }
    remove(taskId) {
      this.pendingTasks.delete(taskId), this.debugTaskTracker?.remove(taskId), this.pendingTasks.size === 0 && this.hasPendingTasks && this.pendingTask.next(false);
    }
    ngOnDestroy() {
      this.pendingTasks.clear(), this.hasPendingTasks && this.pendingTask.next(false), this.destroyed = true, this.pendingTask.unsubscribe();
    }
    static \u0275prov = \u0275\u0275defineInjectable({ token: PendingTasksInternal2, providedIn: "root", factory: () => new PendingTasksInternal2() });
  }
  return PendingTasksInternal2;
})(), EventEmitter_ = class extends Subject {
  __isAsync;
  destroyRef = void 0;
  pendingTasks = void 0;
  constructor(isAsync = false) {
    super(), this.__isAsync = isAsync, isInInjectionContext() && (this.destroyRef = inject2(DestroyRef, { optional: true }) ?? void 0, this.pendingTasks = inject2(PendingTasksInternal, { optional: true }) ?? void 0);
  }
  emit(value) {
    let prevConsumer = setActiveConsumer(null);
    try {
      super.next(value);
    } finally {
      setActiveConsumer(prevConsumer);
    }
  }
  subscribe(observerOrNext, error, complete) {
    let nextFn = observerOrNext, errorFn = error || (() => null), completeFn = complete;
    if (observerOrNext && typeof observerOrNext == "object") {
      let observer = observerOrNext;
      nextFn = observer.next?.bind(observer), errorFn = observer.error?.bind(observer), completeFn = observer.complete?.bind(observer);
    }
    this.__isAsync && (errorFn = this.wrapInTimeout(errorFn), nextFn && (nextFn = this.wrapInTimeout(nextFn)), completeFn && (completeFn = this.wrapInTimeout(completeFn)));
    let sink = super.subscribe({ next: nextFn, error: errorFn, complete: completeFn });
    return observerOrNext instanceof Subscription && observerOrNext.add(sink), sink;
  }
  wrapInTimeout(fn) {
    return (value) => {
      let taskId = this.pendingTasks?.add();
      setTimeout(() => {
        try {
          fn(value);
        } finally {
          taskId !== void 0 && this.pendingTasks?.remove(taskId);
        }
      });
    };
  }
}, EventEmitter = EventEmitter_;
function noop2(...args) {
}
function scheduleCallbackWithRafRace(callback) {
  let timeoutId, animationFrameId;
  function cleanup() {
    callback = noop2;
    try {
      animationFrameId !== void 0 && typeof cancelAnimationFrame == "function" && cancelAnimationFrame(animationFrameId), timeoutId !== void 0 && clearTimeout(timeoutId);
    } catch {
    }
  }
  return timeoutId = setTimeout(() => {
    callback(), cleanup();
  }), typeof requestAnimationFrame == "function" && (animationFrameId = requestAnimationFrame(() => {
    callback(), cleanup();
  })), () => cleanup();
}
function scheduleCallbackWithMicrotask(callback) {
  return queueMicrotask(() => callback()), () => {
    callback = noop2;
  };
}
var isAngularZoneProperty = "isAngularZone", angularZoneInstanceIdProperty = isAngularZoneProperty + "_ID", ngZoneInstanceId = 0, NgZone = class _NgZone {
  hasPendingMacrotasks = false;
  hasPendingMicrotasks = false;
  isStable = true;
  onUnstable = new EventEmitter(false);
  onMicrotaskEmpty = new EventEmitter(false);
  onStable = new EventEmitter(false);
  onError = new EventEmitter(false);
  constructor(options) {
    let { enableLongStackTrace = false, shouldCoalesceEventChangeDetection = false, shouldCoalesceRunChangeDetection = false, scheduleInRootZone = SCHEDULE_IN_ROOT_ZONE_DEFAULT } = options;
    if (typeof Zone > "u") throw new RuntimeError(908, false);
    Zone.assertZonePatched();
    let self = this;
    self._nesting = 0, self._outer = self._inner = Zone.current, Zone.TaskTrackingZoneSpec && (self._inner = self._inner.fork(new Zone.TaskTrackingZoneSpec())), enableLongStackTrace && Zone.longStackTraceZoneSpec && (self._inner = self._inner.fork(Zone.longStackTraceZoneSpec)), self.shouldCoalesceEventChangeDetection = !shouldCoalesceRunChangeDetection && shouldCoalesceEventChangeDetection, self.shouldCoalesceRunChangeDetection = shouldCoalesceRunChangeDetection, self.callbackScheduled = false, self.scheduleInRootZone = scheduleInRootZone, forkInnerZoneWithAngularBehavior(self);
  }
  static isInAngularZone() {
    return typeof Zone < "u" && Zone.current.get(isAngularZoneProperty) === true;
  }
  static assertInAngularZone() {
    if (!_NgZone.isInAngularZone()) throw new RuntimeError(909, false);
  }
  static assertNotInAngularZone() {
    if (_NgZone.isInAngularZone()) throw new RuntimeError(909, false);
  }
  run(fn, applyThis, applyArgs) {
    return this._inner.run(fn, applyThis, applyArgs);
  }
  runTask(fn, applyThis, applyArgs, name) {
    let zone = this._inner, task = zone.scheduleEventTask("NgZoneEvent: " + name, fn, EMPTY_PAYLOAD, noop2, noop2);
    try {
      return zone.runTask(task, applyThis, applyArgs);
    } finally {
      zone.cancelTask(task);
    }
  }
  runGuarded(fn, applyThis, applyArgs) {
    return this._inner.runGuarded(fn, applyThis, applyArgs);
  }
  runOutsideAngular(fn) {
    return this._outer.run(fn);
  }
}, EMPTY_PAYLOAD = {};
function checkStable(zone) {
  if (zone._nesting == 0 && !zone.hasPendingMicrotasks && !zone.isStable) try {
    zone._nesting++, zone.onMicrotaskEmpty.emit(null);
  } finally {
    if (zone._nesting--, !zone.hasPendingMicrotasks) try {
      zone.runOutsideAngular(() => zone.onStable.emit(null));
    } finally {
      zone.isStable = true;
    }
  }
}
function delayChangeDetectionForEvents(zone) {
  if (zone.isCheckStableRunning || zone.callbackScheduled) return;
  zone.callbackScheduled = true;
  function scheduleCheckStable() {
    scheduleCallbackWithRafRace(() => {
      zone.callbackScheduled = false, updateMicroTaskStatus(zone), zone.isCheckStableRunning = true, checkStable(zone), zone.isCheckStableRunning = false;
    });
  }
  zone.scheduleInRootZone ? Zone.root.run(() => {
    scheduleCheckStable();
  }) : zone._outer.run(() => {
    scheduleCheckStable();
  }), updateMicroTaskStatus(zone);
}
function forkInnerZoneWithAngularBehavior(zone) {
  let delayChangeDetectionForEventsDelegate = () => {
    delayChangeDetectionForEvents(zone);
  }, instanceId = ngZoneInstanceId++;
  zone._inner = zone._inner.fork({ name: "angular", properties: { [isAngularZoneProperty]: true, [angularZoneInstanceIdProperty]: instanceId, [angularZoneInstanceIdProperty + instanceId]: true }, onInvokeTask: (delegate, current, target, task, applyThis, applyArgs) => {
    if (shouldBeIgnoredByZone(applyArgs)) return delegate.invokeTask(target, task, applyThis, applyArgs);
    try {
      return onEnter(zone), delegate.invokeTask(target, task, applyThis, applyArgs);
    } finally {
      (zone.shouldCoalesceEventChangeDetection && task.type === "eventTask" || zone.shouldCoalesceRunChangeDetection) && delayChangeDetectionForEventsDelegate(), onLeave(zone);
    }
  }, onInvoke: (delegate, current, target, callback, applyThis, applyArgs, source) => {
    try {
      return onEnter(zone), delegate.invoke(target, callback, applyThis, applyArgs, source);
    } finally {
      zone.shouldCoalesceRunChangeDetection && !zone.callbackScheduled && !isSchedulerTick(applyArgs) && delayChangeDetectionForEventsDelegate(), onLeave(zone);
    }
  }, onHasTask: (delegate, current, target, hasTaskState) => {
    delegate.hasTask(target, hasTaskState), current === target && (hasTaskState.change == "microTask" ? (zone._hasPendingMicrotasks = hasTaskState.microTask, updateMicroTaskStatus(zone), checkStable(zone)) : hasTaskState.change == "macroTask" && (zone.hasPendingMacrotasks = hasTaskState.macroTask));
  }, onHandleError: (delegate, current, target, error) => (delegate.handleError(target, error), zone.runOutsideAngular(() => zone.onError.emit(error)), false) });
}
function updateMicroTaskStatus(zone) {
  zone._hasPendingMicrotasks || (zone.shouldCoalesceEventChangeDetection || zone.shouldCoalesceRunChangeDetection) && zone.callbackScheduled === true ? zone.hasPendingMicrotasks = true : zone.hasPendingMicrotasks = false;
}
function onEnter(zone) {
  zone._nesting++, zone.isStable && (zone.isStable = false, zone.onUnstable.emit(null));
}
function onLeave(zone) {
  zone._nesting--, checkStable(zone);
}
var NoopNgZone = class {
  hasPendingMicrotasks = false;
  hasPendingMacrotasks = false;
  isStable = true;
  onUnstable = new EventEmitter();
  onMicrotaskEmpty = new EventEmitter();
  onStable = new EventEmitter();
  onError = new EventEmitter();
  run(fn, applyThis, applyArgs) {
    return fn.apply(applyThis, applyArgs);
  }
  runGuarded(fn, applyThis, applyArgs) {
    return fn.apply(applyThis, applyArgs);
  }
  runOutsideAngular(fn) {
    return fn();
  }
  runTask(fn, applyThis, applyArgs, name) {
    return fn.apply(applyThis, applyArgs);
  }
};
function shouldBeIgnoredByZone(applyArgs) {
  return hasApplyArgsData(applyArgs, "__ignore_ng_zone__");
}
function isSchedulerTick(applyArgs) {
  return hasApplyArgsData(applyArgs, "__scheduler_tick__");
}
function hasApplyArgsData(applyArgs, key) {
  return !Array.isArray(applyArgs) || applyArgs.length !== 1 ? false : applyArgs[0]?.data?.[key] === true;
}
var ErrorHandler = class {
  _console = console;
  handleError(error) {
    this._console.error("ERROR", error);
  }
};
function encapsulateBoundaryError(error) {
  return isErrorLike(error) ? error : new ErrorBoundaryWrappedError(error);
}
function isErrorLike(error) {
  return error instanceof Error || typeof error == "object" && error !== null && typeof error.name == "string" && typeof error.message == "string";
}
var ErrorBoundaryWrappedError = class extends Error {
  constructor(error) {
    super(String(error), { cause: error }), this.name = "ErrorBoundaryWrappedError";
  }
}, INTERNAL_APPLICATION_ERROR_HANDLER = new InjectionToken("", { factory: () => {
  let zone = inject2(NgZone), injector = inject2(EnvironmentInjector), userErrorHandler;
  return (e) => {
    zone.runOutsideAngular(() => {
      injector.destroyed && !userErrorHandler ? setTimeout(() => {
        throw e;
      }) : (userErrorHandler ??= injector.get(ErrorHandler), userErrorHandler.handleError(e));
    });
  };
} }), errorHandlerEnvironmentInitializer = { provide: ENVIRONMENT_INITIALIZER, useValue: () => {
  let handler = inject2(ErrorHandler, { optional: true });
}, multi: true }, globalErrorListeners = new InjectionToken("", { factory: () => {
  let window3 = inject2(DOCUMENT).defaultView;
  if (!window3) return;
  let errorHandler2 = inject2(INTERNAL_APPLICATION_ERROR_HANDLER), rejectionListener = (e) => {
    errorHandler2(e.reason), e.preventDefault();
  }, errorListener = (e) => {
    e.error ? errorHandler2(e.error) : errorHandler2(new Error(e.message, { cause: e })), e.preventDefault();
  }, setupEventListeners = () => {
    window3.addEventListener("unhandledrejection", rejectionListener), window3.addEventListener("error", errorListener);
  };
  typeof Zone < "u" ? Zone.root.run(setupEventListeners) : setupEventListeners(), inject2(DestroyRef).onDestroy(() => {
    window3.removeEventListener("error", errorListener), window3.removeEventListener("unhandledrejection", rejectionListener);
  });
} });
function provideBrowserGlobalErrorListeners() {
  return makeEnvironmentProviders([provideEnvironmentInitializer(() => {
    inject2(globalErrorListeners);
  })]);
}
function signal(initialValue, options) {
  let [get, set, update] = createSignal(initialValue, options?.equal), signalFn = get, node = signalFn[SIGNAL];
  return signalFn.set = set, signalFn.update = update, signalFn.asReadonly = signalAsReadonlyFn.bind(signalFn), signalFn;
}
function signalAsReadonlyFn() {
  let node = this[SIGNAL];
  if (node.readonlyFn === void 0) {
    let readonlyFn = () => this();
    readonlyFn[SIGNAL] = node, node.readonlyFn = readonlyFn;
  }
  return node.readonlyFn;
}
var APP_ID = new InjectionToken("", { factory: () => DEFAULT_APP_ID }), DEFAULT_APP_ID = "ng";
var PLATFORM_INITIALIZER = new InjectionToken(""), PLATFORM_ID = new InjectionToken("", { providedIn: "platform", factory: () => "unknown" }), ANIMATION_MODULE_TYPE = new InjectionToken(""), CSP_NONCE = new InjectionToken("", { factory: () => inject2(DOCUMENT).body?.querySelector("[ngCspNonce]")?.getAttribute("ngCspNonce") || null });
var ViewContext = /* @__PURE__ */ (() => {
  class ViewContext2 {
    view;
    node;
    constructor(view, node) {
      this.view = view, this.node = node;
    }
    static __NG_ELEMENT_ID__ = injectViewContext;
  }
  return ViewContext2;
})();
function injectViewContext() {
  return new ViewContext(getLView(), getCurrentTNode());
}
var ChangeDetectionScheduler = class {
}, ZONELESS_ENABLED = new InjectionToken("", { factory: () => true });
var SCHEDULE_IN_ROOT_ZONE = new InjectionToken(""), EffectScheduler = (() => {
  class EffectScheduler2 {
    static \u0275prov = \u0275\u0275defineInjectable({ token: EffectScheduler2, providedIn: "root", factory: () => new ZoneAwareEffectScheduler() });
  }
  return EffectScheduler2;
})(), ZoneAwareEffectScheduler = class {
  dirtyEffectCount = 0;
  queues = /* @__PURE__ */ new Map();
  add(handle) {
    this.enqueue(handle), this.schedule(handle);
  }
  schedule(handle) {
    handle.dirty && this.dirtyEffectCount++;
  }
  remove(handle) {
    let zone = handle.zone, queue = this.queues.get(zone);
    queue.has(handle) && (queue.delete(handle), handle.dirty && this.dirtyEffectCount--);
  }
  enqueue(handle) {
    let zone = handle.zone;
    this.queues.has(zone) || this.queues.set(zone, /* @__PURE__ */ new Set());
    let queue = this.queues.get(zone);
    queue.has(handle) || queue.add(handle);
  }
  flush() {
    for (; this.dirtyEffectCount > 0; ) {
      let ranOneEffect = false;
      for (let [zone, queue] of this.queues) zone === null ? ranOneEffect ||= this.flushQueue(queue) : ranOneEffect ||= zone.run(() => this.flushQueue(queue));
      ranOneEffect || (this.dirtyEffectCount = 0);
    }
  }
  flushQueue(queue) {
    let ranOneEffect = false;
    for (let handle of queue) handle.dirty && (this.dirtyEffectCount--, ranOneEffect = true, handle.run());
    return ranOneEffect;
  }
}, EffectRefImpl = class {
  [SIGNAL];
  constructor(node) {
    this[SIGNAL] = node;
  }
  destroy() {
    this[SIGNAL].destroy();
  }
};
function effect(effectFn, options) {
  let injector = options?.injector ?? inject2(Injector), destroyRef = options?.manualCleanup !== true ? injector.get(DestroyRef) : null, node, viewContext = injector.get(ViewContext, null, { optional: true }), notifier = injector.get(ChangeDetectionScheduler);
  return viewContext !== null ? (node = createViewEffect(viewContext.view, notifier, effectFn), destroyRef instanceof NodeInjectorDestroyRef && destroyRef._lView === viewContext.view && (destroyRef = null)) : node = createRootEffect(effectFn, injector.get(EffectScheduler), notifier), node.injector = injector, destroyRef !== null && (node.onDestroyFns = [destroyRef.onDestroy(() => node.destroy())]), new EffectRefImpl(node);
}
var EFFECT_NODE = __spreadProps(__spreadValues({}, BASE_EFFECT_NODE), { cleanupFns: void 0, zone: null, onDestroyFns: null, run() {
  let prevRefreshingViews = setIsRefreshingViews(false);
  try {
    runEffect(this);
  } finally {
    setIsRefreshingViews(prevRefreshingViews);
  }
}, cleanup() {
  if (!this.cleanupFns?.length) return;
  let prevConsumer = setActiveConsumer(null);
  try {
    for (; this.cleanupFns.length; ) this.cleanupFns.pop()();
  } finally {
    this.cleanupFns = [], setActiveConsumer(prevConsumer);
  }
} }), ROOT_EFFECT_NODE = __spreadProps(__spreadValues({}, EFFECT_NODE), { consumerMarkedDirty() {
  this.scheduler.schedule(this), this.notifier.notify(12);
}, destroy() {
  if (consumerDestroy(this), this.onDestroyFns !== null) for (let fn of this.onDestroyFns) fn();
  this.cleanup(), this.scheduler.remove(this);
} }), VIEW_EFFECT_NODE = __spreadProps(__spreadValues({}, EFFECT_NODE), { consumerMarkedDirty() {
  this.view[FLAGS] |= 8192, markAncestorsForTraversal(this.view), this.notifier.notify(13);
}, destroy() {
  if (consumerDestroy(this), this.onDestroyFns !== null) for (let fn of this.onDestroyFns) fn();
  this.cleanup(), this.view[EFFECTS]?.delete(this);
} });
function createViewEffect(view, notifier, fn) {
  let node = Object.create(VIEW_EFFECT_NODE);
  return node.view = view, node.zone = typeof Zone < "u" ? Zone.current : null, node.notifier = notifier, node.userFn = fn, node.fn = createEffectFn(node, fn), view[EFFECTS] ??= /* @__PURE__ */ new Set(), view[EFFECTS].add(node), node.consumerMarkedDirty(node), node;
}
function createRootEffect(fn, scheduler, notifier) {
  let node = Object.create(ROOT_EFFECT_NODE);
  return node.userFn = fn, node.fn = createEffectFn(node, fn), node.scheduler = scheduler, node.notifier = notifier, node.zone = typeof Zone < "u" ? Zone.current : null, node.scheduler.add(node), node.notifier.notify(12), node;
}
function createEffectFn(node, fn) {
  return () => {
    fn((cleanupFn) => (node.cleanupFns ??= []).push(cleanupFn));
  };
}
function isSignal(value) {
  return typeof value == "function" && value[SIGNAL] !== void 0;
}
function isWritableSignal(value) {
  return isSignal(value) && typeof value.set == "function";
}
var REQUIRED_UNSET_VALUE = /* @__PURE__ */ Symbol("InputSignalNode#UNSET"), INPUT_SIGNAL_NODE = __spreadProps(__spreadValues({}, SIGNAL_NODE), { transformFn: void 0, applyValueToInputSignal(node, value) {
  signalSetFn(node, value);
} });
function noSideEffects(fn) {
  return { toString: fn }.toString();
}
var ProfilerEvent = (function(ProfilerEvent2) {
  return ProfilerEvent2[ProfilerEvent2.TemplateCreateStart = 0] = "TemplateCreateStart", ProfilerEvent2[ProfilerEvent2.TemplateCreateEnd = 1] = "TemplateCreateEnd", ProfilerEvent2[ProfilerEvent2.TemplateUpdateStart = 2] = "TemplateUpdateStart", ProfilerEvent2[ProfilerEvent2.TemplateUpdateEnd = 3] = "TemplateUpdateEnd", ProfilerEvent2[ProfilerEvent2.LifecycleHookStart = 4] = "LifecycleHookStart", ProfilerEvent2[ProfilerEvent2.LifecycleHookEnd = 5] = "LifecycleHookEnd", ProfilerEvent2[ProfilerEvent2.OutputStart = 6] = "OutputStart", ProfilerEvent2[ProfilerEvent2.OutputEnd = 7] = "OutputEnd", ProfilerEvent2[ProfilerEvent2.BootstrapApplicationStart = 8] = "BootstrapApplicationStart", ProfilerEvent2[ProfilerEvent2.BootstrapApplicationEnd = 9] = "BootstrapApplicationEnd", ProfilerEvent2[ProfilerEvent2.BootstrapComponentStart = 10] = "BootstrapComponentStart", ProfilerEvent2[ProfilerEvent2.BootstrapComponentEnd = 11] = "BootstrapComponentEnd", ProfilerEvent2[ProfilerEvent2.ChangeDetectionStart = 12] = "ChangeDetectionStart", ProfilerEvent2[ProfilerEvent2.ChangeDetectionEnd = 13] = "ChangeDetectionEnd", ProfilerEvent2[ProfilerEvent2.ChangeDetectionSyncStart = 14] = "ChangeDetectionSyncStart", ProfilerEvent2[ProfilerEvent2.ChangeDetectionSyncEnd = 15] = "ChangeDetectionSyncEnd", ProfilerEvent2[ProfilerEvent2.AfterRenderHooksStart = 16] = "AfterRenderHooksStart", ProfilerEvent2[ProfilerEvent2.AfterRenderHooksEnd = 17] = "AfterRenderHooksEnd", ProfilerEvent2[ProfilerEvent2.ComponentStart = 18] = "ComponentStart", ProfilerEvent2[ProfilerEvent2.ComponentEnd = 19] = "ComponentEnd", ProfilerEvent2[ProfilerEvent2.DeferBlockStateStart = 20] = "DeferBlockStateStart", ProfilerEvent2[ProfilerEvent2.DeferBlockStateEnd = 21] = "DeferBlockStateEnd", ProfilerEvent2[ProfilerEvent2.DynamicComponentStart = 22] = "DynamicComponentStart", ProfilerEvent2[ProfilerEvent2.DynamicComponentEnd = 23] = "DynamicComponentEnd", ProfilerEvent2[ProfilerEvent2.HostBindingsUpdateStart = 24] = "HostBindingsUpdateStart", ProfilerEvent2[ProfilerEvent2.HostBindingsUpdateEnd = 25] = "HostBindingsUpdateEnd", ProfilerEvent2;
})(ProfilerEvent || {}), SimpleChange = class {
  previousValue;
  currentValue;
  firstChange;
  constructor(previousValue, currentValue, firstChange) {
    this.previousValue = previousValue, this.currentValue = currentValue, this.firstChange = firstChange;
  }
  isFirstChange() {
    return this.firstChange;
  }
};
function applyValueToInputField(instance, inputSignalNode, privateName, value) {
  inputSignalNode !== null ? inputSignalNode.applyValueToInputSignal(inputSignalNode, value) : instance[privateName] = value;
}
var _ngOnChangesFeatureImpl = null, \u0275\u0275NgOnChangesFeature = (() => {
  _ngOnChangesFeatureImpl = NgOnChangesFeatureImpl;
  let \u0275\u0275NgOnChangesFeatureImpl = () => NgOnChangesFeatureImpl;
  return \u0275\u0275NgOnChangesFeatureImpl.ngInherit = true, \u0275\u0275NgOnChangesFeatureImpl;
})();
function getNgOnChangesFeatureImpl() {
  return _ngOnChangesFeatureImpl;
}
function NgOnChangesFeatureImpl(definition) {
  return definition.type.prototype.ngOnChanges && (definition.setInput = ngOnChangesSetInput), rememberChangeHistoryAndInvokeOnChangesHook;
}
function rememberChangeHistoryAndInvokeOnChangesHook() {
  let simpleChangesStore = getSimpleChangesStore(this), current = simpleChangesStore?.current;
  if (current) {
    let previous = simpleChangesStore.previous;
    if (previous === EMPTY_OBJ) simpleChangesStore.previous = current;
    else for (let key in current) previous[key] = current[key];
    simpleChangesStore.current = null, this.ngOnChanges(current);
  }
}
function ngOnChangesSetInput(instance, inputSignalNode, value, publicName, privateName) {
  let declaredName = this.declaredInputs[publicName], simpleChangesStore = getSimpleChangesStore(instance) || setSimpleChangesStore(instance, { previous: EMPTY_OBJ, current: null }), current = simpleChangesStore.current || (simpleChangesStore.current = {}), previous = simpleChangesStore.previous, previousChange = previous[declaredName];
  current[declaredName] = new SimpleChange(previousChange && previousChange.currentValue, value, previous === EMPTY_OBJ), applyValueToInputField(instance, inputSignalNode, privateName, value);
}
var SIMPLE_CHANGES_STORE = "__ngSimpleChanges__";
function getSimpleChangesStore(instance) {
  return Object.hasOwn(instance, SIMPLE_CHANGES_STORE) && instance[SIMPLE_CHANGES_STORE] || null;
}
function setSimpleChangesStore(instance, store2) {
  return instance[SIMPLE_CHANGES_STORE] = store2;
}
var profilerCallbacks = [];
var profiler = function(event, instance = null, eventFn) {
  for (let i = 0; i < profilerCallbacks.length; i++) {
    let profilerCallback = profilerCallbacks[i];
    profilerCallback(event, instance, eventFn);
  }
};
function registerPreOrderHooks(directiveIndex, directiveDef, tView) {
  let { ngOnChanges, ngOnInit, ngDoCheck } = directiveDef.type.prototype;
  if (ngOnChanges) {
    let wrappedOnChanges = getNgOnChangesFeatureImpl()(directiveDef);
    (tView.preOrderHooks ??= []).push(directiveIndex, wrappedOnChanges), (tView.preOrderCheckHooks ??= []).push(directiveIndex, wrappedOnChanges);
  }
  ngOnInit && (tView.preOrderHooks ??= []).push(0 - directiveIndex, ngOnInit), ngDoCheck && ((tView.preOrderHooks ??= []).push(directiveIndex, ngDoCheck), (tView.preOrderCheckHooks ??= []).push(directiveIndex, ngDoCheck));
}
function registerPostOrderHooks(tView, tNode) {
  for (let i = tNode.directiveStart, end = tNode.directiveEnd; i < end; i++) {
    let lifecycleHooks = tView.data[i].type.prototype, { ngAfterContentInit, ngAfterContentChecked, ngAfterViewInit, ngAfterViewChecked, ngOnDestroy } = lifecycleHooks;
    ngAfterContentInit && (tView.contentHooks ??= []).push(-i, ngAfterContentInit), ngAfterContentChecked && ((tView.contentHooks ??= []).push(i, ngAfterContentChecked), (tView.contentCheckHooks ??= []).push(i, ngAfterContentChecked)), ngAfterViewInit && (tView.viewHooks ??= []).push(-i, ngAfterViewInit), ngAfterViewChecked && ((tView.viewHooks ??= []).push(i, ngAfterViewChecked), (tView.viewCheckHooks ??= []).push(i, ngAfterViewChecked)), ngOnDestroy != null && (tView.destroyHooks ??= []).push(i, ngOnDestroy);
  }
}
function executeCheckHooks(lView, hooks, nodeIndex) {
  callHooks(lView, hooks, 3, nodeIndex);
}
function executeInitAndCheckHooks(lView, hooks, initPhase, nodeIndex) {
  (lView[FLAGS] & 3) === initPhase && callHooks(lView, hooks, initPhase, nodeIndex);
}
function incrementInitPhaseFlags(lView, initPhase) {
  let flags = lView[FLAGS];
  (flags & 3) === initPhase && (flags &= 16383, flags += 1, lView[FLAGS] = flags);
}
function callHooks(currentView, arr, initPhase, currentNodeIndex) {
  let startIndex = currentNodeIndex !== void 0 ? currentView[PREORDER_HOOK_FLAGS] & 65535 : 0, nodeIndexLimit = currentNodeIndex ?? -1, max = arr.length - 1, lastNodeIndexFound = 0;
  for (let i = startIndex; i < max; i++) if (typeof arr[i + 1] == "number") {
    if (lastNodeIndexFound = arr[i], currentNodeIndex != null && lastNodeIndexFound >= currentNodeIndex) break;
  } else arr[i] < 0 && (currentView[PREORDER_HOOK_FLAGS] += 65536), (lastNodeIndexFound < nodeIndexLimit || nodeIndexLimit == -1) && (callHook(currentView, initPhase, arr, i), currentView[PREORDER_HOOK_FLAGS] = (currentView[PREORDER_HOOK_FLAGS] & 4294901760) + i + 2), i++;
}
function callHookInternal(directive, hook) {
  profiler(ProfilerEvent.LifecycleHookStart, directive, hook);
  let prevConsumer = setActiveConsumer(null);
  try {
    hook.call(directive);
  } finally {
    setActiveConsumer(prevConsumer), profiler(ProfilerEvent.LifecycleHookEnd, directive, hook);
  }
}
function callHook(currentView, initPhase, arr, i) {
  let isInitHook = arr[i] < 0, hook = arr[i + 1], directiveIndex = isInitHook ? -arr[i] : arr[i], directive = currentView[directiveIndex];
  isInitHook ? currentView[FLAGS] >> 14 < currentView[PREORDER_HOOK_FLAGS] >> 16 && (currentView[FLAGS] & 3) === initPhase && (currentView[FLAGS] += 16384, callHookInternal(directive, hook)) : callHookInternal(directive, hook);
}
var NO_PARENT_INJECTOR = -1, NodeInjectorFactory = class {
  factory;
  name;
  injectImpl;
  resolving = false;
  canSeeViewProviders;
  multi;
  componentProviders;
  index;
  providerFactory;
  constructor(factory, isViewProvider, injectImplementation, name) {
    this.factory = factory, this.name = name, this.canSeeViewProviders = isViewProvider, this.injectImpl = injectImplementation;
  }
};
function hasClassInput(tNode) {
  return (tNode.flags & 8) !== 0;
}
function hasStyleInput(tNode) {
  return (tNode.flags & 16) !== 0;
}
function setUpAttributes(renderer, native, attrs) {
  let i = 0;
  for (; i < attrs.length; ) {
    let value = attrs[i];
    if (typeof value == "number") {
      if (value !== 0) break;
      i++;
      let namespaceURI = attrs[i++], attrName = attrs[i++], attrVal = attrs[i++];
      renderer.setAttribute(native, attrName, attrVal, namespaceURI);
    } else {
      let attrName = value, attrVal = attrs[++i];
      isAnimationProp(attrName) ? renderer.setProperty(native, attrName, attrVal) : renderer.setAttribute(native, attrName, attrVal), i++;
    }
  }
  return i;
}
function isNameOnlyAttributeMarker(marker) {
  return marker === 3 || marker === 4 || marker === 6;
}
function isAnimationProp(name) {
  return name.charCodeAt(0) === 64;
}
function mergeHostAttrs(dst, src) {
  if (!(src === null || src.length === 0)) if (dst === null || dst.length === 0) dst = src.slice();
  else {
    let srcMarker = -1;
    for (let i = 0; i < src.length; i++) {
      let item = src[i];
      typeof item == "number" ? srcMarker = item : srcMarker === 0 || (srcMarker === -1 || srcMarker === 2 ? mergeHostAttribute(dst, srcMarker, item, null, src[++i]) : mergeHostAttribute(dst, srcMarker, item, null, null));
    }
  }
  return dst;
}
function mergeHostAttribute(dst, marker, key1, key2, value) {
  let i = 0, markerInsertPosition = dst.length;
  if (marker === -1) markerInsertPosition = -1;
  else for (; i < dst.length; ) {
    let dstValue = dst[i++];
    if (typeof dstValue == "number") {
      if (dstValue === marker) {
        markerInsertPosition = -1;
        break;
      } else if (dstValue > marker) {
        markerInsertPosition = i - 1;
        break;
      }
    }
  }
  for (; i < dst.length; ) {
    let item = dst[i];
    if (typeof item == "number") break;
    if (item === key1) {
      value !== null && (dst[i + 1] = value);
      return;
    }
    i++, value !== null && i++;
  }
  markerInsertPosition !== -1 && (dst.splice(markerInsertPosition, 0, marker), i = markerInsertPosition + 1), dst.splice(i++, 0, key1), value !== null && dst.splice(i++, 0, value);
}
function hasParentInjector(parentLocation) {
  return parentLocation !== NO_PARENT_INJECTOR;
}
function getParentInjectorIndex(parentLocation) {
  return parentLocation & 32767;
}
function getParentInjectorViewOffset(parentLocation) {
  return parentLocation >> 16;
}
function getParentInjectorView(location2, startView) {
  let viewOffset = getParentInjectorViewOffset(location2), parentView = startView;
  for (; viewOffset > 0; ) parentView = parentView[DECLARATION_VIEW], viewOffset--;
  return parentView;
}
var includeViewProviders = true;
function setIncludeViewProviders(v) {
  let oldValue = includeViewProviders;
  return includeViewProviders = v, oldValue;
}
var BLOOM_SIZE = 256, BLOOM_MASK = BLOOM_SIZE - 1, BLOOM_BUCKET_BITS = 5, nextNgElementId = 0, NOT_FOUND2 = {};
function bloomAdd(injectorIndex, tView, type) {
  let id;
  typeof type == "string" ? id = type.charCodeAt(0) || 0 : Object.hasOwn(type, NG_ELEMENT_ID) && (id = type[NG_ELEMENT_ID]), id == null && (id = type[NG_ELEMENT_ID] = nextNgElementId++);
  let bloomHash = id & BLOOM_MASK, mask = 1 << bloomHash;
  tView.data[injectorIndex + (bloomHash >> BLOOM_BUCKET_BITS)] |= mask;
}
function getOrCreateNodeInjectorForNode(tNode, lView) {
  let existingInjectorIndex = getInjectorIndex(tNode, lView);
  if (existingInjectorIndex !== -1) return existingInjectorIndex;
  let tView = lView[TVIEW];
  tView.firstCreatePass && (tNode.injectorIndex = lView.length, insertBloom(tView.data, tNode), insertBloom(lView, null), insertBloom(tView.blueprint, null));
  let parentLoc = getParentInjectorLocation(tNode, lView), injectorIndex = tNode.injectorIndex;
  if (hasParentInjector(parentLoc)) {
    let parentIndex = getParentInjectorIndex(parentLoc), parentLView = getParentInjectorView(parentLoc, lView), parentData = parentLView[TVIEW].data;
    for (let i = 0; i < 8; i++) lView[injectorIndex + i] = parentLView[parentIndex + i] | parentData[parentIndex + i];
  }
  return lView[injectorIndex + 8] = parentLoc, injectorIndex;
}
function insertBloom(arr, footer) {
  arr.push(0, 0, 0, 0, 0, 0, 0, 0, footer);
}
function getInjectorIndex(tNode, lView) {
  return tNode.injectorIndex === -1 || tNode.parent && tNode.parent.injectorIndex === tNode.injectorIndex || lView[tNode.injectorIndex + 8] === null ? -1 : tNode.injectorIndex;
}
function getParentInjectorLocation(tNode, lView) {
  if (tNode.parent && tNode.parent.injectorIndex !== -1) return tNode.parent.injectorIndex;
  let declarationViewOffset = 0, parentTNode = null, lViewCursor = lView;
  for (; lViewCursor !== null; ) {
    if (parentTNode = getTNodeFromLView(lViewCursor), parentTNode === null) return NO_PARENT_INJECTOR;
    if (declarationViewOffset++, lViewCursor = lViewCursor[DECLARATION_VIEW], parentTNode.injectorIndex !== -1) return parentTNode.injectorIndex | declarationViewOffset << 16;
  }
  return NO_PARENT_INJECTOR;
}
function diPublicInInjector(injectorIndex, tView, token) {
  bloomAdd(injectorIndex, tView, token);
}
function notFoundValueOrThrow(notFoundValue, token, flags) {
  if (flags & 8 || notFoundValue !== void 0) return notFoundValue;
  throwProviderNotFoundError(token, "NodeInjector");
}
function lookupTokenUsingModuleInjector(lView, token, flags, notFoundValue) {
  if (flags & 8 && notFoundValue === void 0 && (notFoundValue = null), (flags & 3) === 0) {
    let moduleInjector = lView[INJECTOR], previousInjectImplementation = setInjectImplementation(void 0);
    try {
      return moduleInjector ? moduleInjector.get(token, notFoundValue, flags & 8) : injectRootLimpMode(token, notFoundValue, flags & 8);
    } finally {
      setInjectImplementation(previousInjectImplementation);
    }
  }
  return notFoundValueOrThrow(notFoundValue, token, flags);
}
function getOrCreateInjectable(tNode, lView, token, flags = 0, notFoundValue) {
  if (tNode !== null) {
    if (lView[FLAGS] & 2048 && !(flags & 2)) {
      let embeddedInjectorValue = lookupTokenUsingEmbeddedInjector(tNode, lView, token, flags, NOT_FOUND2);
      if (embeddedInjectorValue !== NOT_FOUND2) return embeddedInjectorValue;
    }
    let value = lookupTokenUsingNodeInjector(tNode, lView, token, flags, NOT_FOUND2);
    if (value !== NOT_FOUND2) return value;
  }
  return lookupTokenUsingModuleInjector(lView, token, flags, notFoundValue);
}
function lookupTokenUsingNodeInjector(tNode, lView, token, flags, notFoundValue) {
  let bloomHash = bloomHashBitOrFactory(token);
  if (typeof bloomHash == "function") {
    if (!enterDI(lView, tNode, flags)) return flags & 1 ? notFoundValueOrThrow(notFoundValue, token, flags) : lookupTokenUsingModuleInjector(lView, token, flags, notFoundValue);
    try {
      let value;
      if (value = bloomHash(flags), value == null && !(flags & 8)) throwProviderNotFoundError(token);
      else return value;
    } finally {
      leaveDI();
    }
  } else if (typeof bloomHash == "number") {
    let previousTView = null, injectorIndex = getInjectorIndex(tNode, lView), parentLocation = NO_PARENT_INJECTOR, hostTElementNode = flags & 1 ? lView[DECLARATION_COMPONENT_VIEW][T_HOST] : null;
    for ((injectorIndex === -1 || flags & 4) && (parentLocation = injectorIndex === -1 ? getParentInjectorLocation(tNode, lView) : lView[injectorIndex + 8], parentLocation === NO_PARENT_INJECTOR || !shouldSearchParent(flags, false) ? injectorIndex = -1 : (previousTView = lView[TVIEW], injectorIndex = getParentInjectorIndex(parentLocation), lView = getParentInjectorView(parentLocation, lView))); injectorIndex !== -1; ) {
      let tView = lView[TVIEW];
      if (bloomHasToken(bloomHash, injectorIndex, tView.data)) {
        let instance = searchTokensOnInjector(injectorIndex, lView, token, previousTView, flags, hostTElementNode);
        if (instance !== NOT_FOUND2) return instance;
      }
      parentLocation = lView[injectorIndex + 8], parentLocation !== NO_PARENT_INJECTOR && shouldSearchParent(flags, lView[TVIEW].data[injectorIndex + 8] === hostTElementNode) && bloomHasToken(bloomHash, injectorIndex, lView) ? (previousTView = tView, injectorIndex = getParentInjectorIndex(parentLocation), lView = getParentInjectorView(parentLocation, lView)) : injectorIndex = -1;
    }
  }
  return notFoundValue;
}
function searchTokensOnInjector(injectorIndex, lView, token, previousTView, flags, hostTElementNode) {
  let currentTView = lView[TVIEW], tNode = currentTView.data[injectorIndex + 8], canAccessViewProviders = previousTView == null ? isComponentHost(tNode) && includeViewProviders : previousTView != currentTView && (tNode.type & 3) !== 0, isHostSpecialCase = flags & 1 && hostTElementNode === tNode, injectableIdx = locateDirectiveOrProvider(tNode, currentTView, token, canAccessViewProviders, isHostSpecialCase);
  return injectableIdx !== null ? getNodeInjectable(lView, currentTView, injectableIdx, tNode, flags) : NOT_FOUND2;
}
function locateDirectiveOrProvider(tNode, tView, token, canAccessViewProviders, isHostSpecialCase) {
  let nodeProviderIndexes = tNode.providerIndexes, tInjectables = tView.data, injectablesStart = nodeProviderIndexes & 1048575, directivesStart = tNode.directiveStart, directiveEnd = tNode.directiveEnd, cptViewProvidersCount = nodeProviderIndexes >> 20, startingIndex = canAccessViewProviders ? injectablesStart : injectablesStart + cptViewProvidersCount, endIndex = isHostSpecialCase ? injectablesStart + cptViewProvidersCount : directiveEnd;
  for (let i = startingIndex; i < endIndex; i++) {
    let providerTokenOrDef = tInjectables[i];
    if (i < directivesStart && token === providerTokenOrDef || i >= directivesStart && providerTokenOrDef.type === token) return i;
  }
  if (isHostSpecialCase) {
    let dirDef = tInjectables[directivesStart];
    if (dirDef && isComponentDef(dirDef) && dirDef.type === token) return directivesStart;
  }
  return null;
}
function getNodeInjectable(lView, tView, index, tNode, flags) {
  let value = lView[index], tData = tView.data;
  if (value instanceof NodeInjectorFactory) {
    let factory = value;
    if (factory.resolving) throw cyclicDependencyError("");
    let previousIncludeViewProviders = setIncludeViewProviders(factory.canSeeViewProviders);
    factory.resolving = true;
    let token = tData[index].type || tData[index], prevInjectContext, previousInjectImplementation = factory.injectImpl ? setInjectImplementation(factory.injectImpl) : null, success = enterDI(lView, tNode, 0);
    try {
      value = lView[index] = factory.factory(void 0, flags, tData, lView, tNode), tView.firstCreatePass && index >= tNode.directiveStart && registerPreOrderHooks(index, tData[index], tView);
    } finally {
      previousInjectImplementation !== null && setInjectImplementation(previousInjectImplementation), setIncludeViewProviders(previousIncludeViewProviders), factory.resolving = false, leaveDI();
    }
  }
  return value;
}
function bloomHashBitOrFactory(token) {
  if (typeof token == "string") return token.charCodeAt(0) || 0;
  let tokenId = Object.hasOwn(token, NG_ELEMENT_ID) ? token[NG_ELEMENT_ID] : void 0;
  return typeof tokenId == "number" ? tokenId >= 0 ? tokenId & BLOOM_MASK : createNodeInjector : tokenId;
}
function bloomHasToken(bloomHash, injectorIndex, injectorView) {
  let mask = 1 << bloomHash;
  return !!(injectorView[injectorIndex + (bloomHash >> BLOOM_BUCKET_BITS)] & mask);
}
function shouldSearchParent(flags, isFirstHostTNode) {
  return !(flags & 2) && !(flags & 1 && isFirstHostTNode);
}
var NodeInjector = class {
  _tNode;
  _lView;
  constructor(_tNode, _lView) {
    this._tNode = _tNode, this._lView = _lView;
  }
  get(token, notFoundValue, flags) {
    return getOrCreateInjectable(this._tNode, this._lView, token, convertToBitFlags(flags), notFoundValue);
  }
};
function createNodeInjector() {
  return new NodeInjector(getCurrentTNode(), getLView());
}
function \u0275\u0275getInheritedFactory(type) {
  return noSideEffects(() => {
    let ownConstructor = type.prototype.constructor, ownFactory = ownConstructor[NG_FACTORY_DEF] || getFactoryOf(ownConstructor), objectPrototype = Object.prototype, parent = Object.getPrototypeOf(type.prototype).constructor;
    for (; parent && parent !== objectPrototype; ) {
      let factory = parent[NG_FACTORY_DEF] || getFactoryOf(parent);
      if (factory && factory !== ownFactory) return factory;
      parent = Object.getPrototypeOf(parent);
    }
    return (t) => new t();
  });
}
function getFactoryOf(type) {
  return isForwardRef(type) ? () => {
    let factory = getFactoryOf(resolveForwardRef(type));
    return factory && factory();
  } : getFactoryDef(type);
}
function lookupTokenUsingEmbeddedInjector(tNode, lView, token, flags, notFoundValue) {
  let currentTNode = tNode, currentLView = lView;
  for (; currentTNode !== null && currentLView !== null && currentLView[FLAGS] & 2048 && !isRootView(currentLView); ) {
    let nodeInjectorValue = lookupTokenUsingNodeInjector(currentTNode, currentLView, token, flags | 2, NOT_FOUND2);
    if (nodeInjectorValue !== NOT_FOUND2) return nodeInjectorValue;
    flags &= -5;
    let parentTNode = currentTNode.parent;
    if (!parentTNode) {
      let embeddedViewInjector = currentLView[EMBEDDED_VIEW_INJECTOR];
      if (embeddedViewInjector) {
        let embeddedViewInjectorValue = embeddedViewInjector.get(token, NOT_FOUND2, flags);
        if (embeddedViewInjectorValue !== NOT_FOUND2) return embeddedViewInjectorValue;
      }
      parentTNode = getTNodeFromLView(currentLView), currentLView = currentLView[DECLARATION_VIEW];
    }
    currentTNode = parentTNode;
  }
  return notFoundValue;
}
function getTNodeFromLView(lView) {
  let tView = lView[TVIEW], tViewType = tView.type;
  return tViewType === 2 ? tView.declTNode : tViewType === 1 ? lView[T_HOST] : null;
}
function \u0275\u0275defineService(opts) {
  return { token: opts.token, providedIn: opts.autoProvided === false ? null : "root", factory: opts.factory, value: void 0 };
}
function injectElementRef() {
  return createElementRef(getCurrentTNode(), getLView());
}
function createElementRef(tNode, lView) {
  return new ElementRef(getNativeByTNode(tNode, lView));
}
var ElementRef = /* @__PURE__ */ (() => {
  class ElementRef2 {
    nativeElement;
    constructor(nativeElement) {
      this.nativeElement = nativeElement;
    }
    static __NG_ELEMENT_ID__ = injectElementRef;
  }
  return ElementRef2;
})();
function unwrapElementRef(value) {
  return value instanceof ElementRef ? value.nativeElement : value;
}
function symbolIterator() {
  return this._results[Symbol.iterator]();
}
var QueryList = class {
  _emitDistinctChangesOnly;
  dirty = true;
  _onDirty = void 0;
  _results = [];
  _changesDetected = false;
  _changes = void 0;
  length = 0;
  first = void 0;
  last = void 0;
  get changes() {
    return this._changes ??= new Subject();
  }
  constructor(_emitDistinctChangesOnly = false) {
    this._emitDistinctChangesOnly = _emitDistinctChangesOnly;
  }
  get(index) {
    return this._results[index];
  }
  map(fn) {
    return this._results.map(fn);
  }
  filter(fn) {
    return this._results.filter(fn);
  }
  find(fn) {
    return this._results.find(fn);
  }
  reduce(fn, init) {
    return this._results.reduce(fn, init);
  }
  forEach(fn) {
    this._results.forEach(fn);
  }
  some(fn) {
    return this._results.some(fn);
  }
  toArray() {
    return this._results.slice();
  }
  toString() {
    return this._results.toString();
  }
  reset(resultsTree, identityAccessor) {
    this.dirty = false;
    let newResultFlat = flatten(resultsTree);
    (this._changesDetected = !arrayEquals(this._results, newResultFlat, identityAccessor)) && (this._results = newResultFlat, this.length = newResultFlat.length, this.last = newResultFlat[this.length - 1], this.first = newResultFlat[0]);
  }
  notifyOnChanges() {
    this._changes !== void 0 && (this._changesDetected || !this._emitDistinctChangesOnly) && this._changes.next(this);
  }
  onDirty(cb) {
    this._onDirty = cb;
  }
  setDirty() {
    this.dirty = true, this._onDirty?.();
  }
  destroy() {
    this._changes !== void 0 && (this._changes.complete(), this._changes.unsubscribe());
  }
  [Symbol.iterator] = symbolIterator;
};
function hasInSkipHydrationBlockFlag(tNode) {
  return (tNode.flags & 128) === 128;
}
var ChangeDetectionStrategy = (function(ChangeDetectionStrategy24) {
  return ChangeDetectionStrategy24[ChangeDetectionStrategy24.OnPush = 0] = "OnPush", ChangeDetectionStrategy24[ChangeDetectionStrategy24.Eager = 1] = "Eager", ChangeDetectionStrategy24[ChangeDetectionStrategy24.Default = 1] = "Default", ChangeDetectionStrategy24;
})(ChangeDetectionStrategy || {}), TRACKED_LVIEWS = /* @__PURE__ */ new Map(), uniqueIdCounter = 0;
function getUniqueLViewId() {
  return uniqueIdCounter++;
}
function registerLView(lView) {
  TRACKED_LVIEWS.set(lView[ID], lView);
}
function unregisterLView(lView) {
  TRACKED_LVIEWS.delete(lView[ID]);
}
var MONKEY_PATCH_KEY_NAME = "__ngContext__";
function attachPatchData(target, data) {
  isLView(data) ? (target[MONKEY_PATCH_KEY_NAME] = data[ID], registerLView(data)) : target[MONKEY_PATCH_KEY_NAME] = data;
}
function getFirstLContainer(lView) {
  return getNearestLContainer(lView[CHILD_HEAD]);
}
function getNextLContainer(container) {
  return getNearestLContainer(container[NEXT]);
}
function getNearestLContainer(viewOrContainer) {
  for (; viewOrContainer !== null && !isLContainer(viewOrContainer); ) viewOrContainer = viewOrContainer[NEXT];
  return viewOrContainer;
}
var DOCUMENT2;
function setDocument(document2) {
  DOCUMENT2 = document2;
}
function getDocument() {
  if (DOCUMENT2 !== void 0) return DOCUMENT2;
  if (typeof document < "u") return document;
  throw new RuntimeError(210, false);
}
var NUM_ROOT_NODES = "r";
var DEFER_BLOCK_ID = "di";
var PRESERVE_HOST_CONTENT_DEFAULT = false, PRESERVE_HOST_CONTENT = new InjectionToken("", { factory: () => PRESERVE_HOST_CONTENT_DEFAULT });
var handledEventElements = /* @__PURE__ */ new WeakMap();
function markEventHandledForElement(event, element) {
  if (event == null || typeof event != "object") return;
  let elements = handledEventElements.get(event);
  elements || (elements = /* @__PURE__ */ new WeakSet(), handledEventElements.set(event, elements)), elements.add(element);
}
var _stashEventListenerImpl = (lView, target, eventName, wrappedListener) => {
};
function stashEventListenerImpl(lView, target, eventName, wrappedListener) {
  _stashEventListenerImpl(lView, target, eventName, wrappedListener);
}
function isDetachedByI18n(tNode) {
  return (tNode.flags & 32) === 32;
}
var _retrieveHydrationInfoImpl = () => null;
function retrieveHydrationInfo(rNode, injector, isRootView2 = false) {
  return _retrieveHydrationInfoImpl(rNode, injector, isRootView2);
}
function refreshContentQueries(tView, lView) {
  let contentQueries = tView.contentQueries;
  if (contentQueries !== null) {
    let prevConsumer = setActiveConsumer(null);
    try {
      for (let i = 0; i < contentQueries.length; i += 2) {
        let queryStartIdx = contentQueries[i], directiveDefIdx = contentQueries[i + 1];
        if (directiveDefIdx !== -1) {
          let directiveDef = tView.data[directiveDefIdx];
          setCurrentQueryIndex(queryStartIdx), directiveDef.contentQueries(2, lView[directiveDefIdx], directiveDefIdx);
        }
      }
    } finally {
      setActiveConsumer(prevConsumer);
    }
  }
}
function executeViewQueryFn(flags, viewQueryFn, component) {
  setCurrentQueryIndex(0);
  let prevConsumer = setActiveConsumer(null);
  try {
    viewQueryFn(flags, component);
  } finally {
    setActiveConsumer(prevConsumer);
  }
}
function executeContentQueries(tView, tNode, lView) {
  if (isContentQueryHost(tNode)) {
    let prevConsumer = setActiveConsumer(null);
    try {
      let start = tNode.directiveStart, end = tNode.directiveEnd;
      for (let directiveIndex = start; directiveIndex < end; directiveIndex++) {
        let def = tView.data[directiveIndex];
        if (def.contentQueries) {
          let directiveInstance = lView[directiveIndex];
          def.contentQueries(1, directiveInstance, directiveIndex);
        }
      }
    } finally {
      setActiveConsumer(prevConsumer);
    }
  }
}
var ViewEncapsulation = (function(ViewEncapsulation5) {
  return ViewEncapsulation5[ViewEncapsulation5.Emulated = 0] = "Emulated", ViewEncapsulation5[ViewEncapsulation5.None = 2] = "None", ViewEncapsulation5[ViewEncapsulation5.ShadowDom = 3] = "ShadowDom", ViewEncapsulation5[ViewEncapsulation5.ExperimentalIsolatedShadowDom = 4] = "ExperimentalIsolatedShadowDom", ViewEncapsulation5;
})(ViewEncapsulation || {});
var SafeValueImpl = class {
  changingThisBreaksApplicationSecurity;
  constructor(changingThisBreaksApplicationSecurity) {
    this.changingThisBreaksApplicationSecurity = changingThisBreaksApplicationSecurity;
  }
  toString() {
    return `SafeValue must use [property]=binding: ${this.changingThisBreaksApplicationSecurity} (see ${XSS_SECURITY_URL})`;
  }
};
function unwrapSafeValue(value) {
  return value instanceof SafeValueImpl ? value.changingThisBreaksApplicationSecurity : value;
}
function createTextNode(renderer, value) {
  return renderer.createText(value);
}
function updateTextNode(renderer, rNode, value) {
  renderer.setValue(rNode, value);
}
function createElementNode(renderer, name, namespace) {
  return renderer.createElement(name, namespace);
}
function nativeInsertBefore(renderer, parent, child, beforeNode, isMove) {
  renderer.insertBefore(parent, child, beforeNode, isMove);
}
function nativeAppendChild(renderer, parent, child) {
  renderer.appendChild(parent, child);
}
function nativeAppendOrInsertBefore(renderer, parent, child, beforeNode, isMove) {
  beforeNode !== null ? nativeInsertBefore(renderer, parent, child, beforeNode, isMove) : nativeAppendChild(renderer, parent, child);
}
function nativeRemoveNode(renderer, rNode, isHostElement, requireSynchronousElementRemoval) {
  renderer.removeChild(null, rNode, isHostElement, requireSynchronousElementRemoval);
}
function writeDirectStyle(renderer, element, newValue) {
  renderer.setAttribute(element, "style", newValue);
}
function writeDirectClass(renderer, element, newValue) {
  newValue === "" ? renderer.removeAttribute(element, "class") : renderer.setAttribute(element, "class", newValue);
}
function setupStaticAttributes(renderer, element, tNode) {
  let { mergedAttrs, classes, styles } = tNode;
  mergedAttrs !== null && setUpAttributes(renderer, element, mergedAttrs), classes !== null && writeDirectClass(renderer, element, classes), styles !== null && writeDirectStyle(renderer, element, styles);
}
function maybeUnwrapFn(value) {
  return value instanceof Function ? value() : value;
}
function classIndexOf(className, classToSearch, startingIndex) {
  let end = className.length;
  for (; ; ) {
    let foundIndex = className.indexOf(classToSearch, startingIndex);
    if (foundIndex === -1) return foundIndex;
    if (foundIndex === 0 || className.charCodeAt(foundIndex - 1) <= 32) {
      let length = classToSearch.length;
      if (foundIndex + length === end || className.charCodeAt(foundIndex + length) <= 32) return foundIndex;
    }
    startingIndex = foundIndex + 1;
  }
}
var NG_TEMPLATE_SELECTOR = "ng-template";
function isCssClassMatching(tNode, attrs, cssClassToMatch, isProjectionMode) {
  let i = 0;
  if (isProjectionMode) {
    for (; i < attrs.length && typeof attrs[i] == "string"; i += 2) if (attrs[i] === "class" && classIndexOf(attrs[i + 1].toLowerCase(), cssClassToMatch, 0) !== -1) return true;
  } else if (isInlineTemplate(tNode)) return false;
  if (i = attrs.indexOf(1, i), i > -1) {
    let item;
    for (; ++i < attrs.length && typeof (item = attrs[i]) == "string"; ) if (item.toLowerCase() === cssClassToMatch) return true;
  }
  return false;
}
function isInlineTemplate(tNode) {
  return tNode.type === 4 && tNode.value !== NG_TEMPLATE_SELECTOR;
}
function hasTagAndTypeMatch(tNode, currentSelector, isProjectionMode) {
  let tagNameToCompare = tNode.type === 4 && !isProjectionMode ? NG_TEMPLATE_SELECTOR : tNode.value;
  return currentSelector === tagNameToCompare;
}
function isNodeMatchingSelector(tNode, selector, isProjectionMode) {
  let mode = 4, nodeAttrs = tNode.attrs, nameOnlyMarkerIdx = nodeAttrs !== null ? getNameOnlyMarkerIndex(nodeAttrs) : 0, skipToNextSelector = false;
  for (let i = 0; i < selector.length; i++) {
    let current = selector[i];
    if (typeof current == "number") {
      if (!skipToNextSelector && !isPositive(mode) && !isPositive(current)) return false;
      if (skipToNextSelector && isPositive(current)) continue;
      skipToNextSelector = false, mode = current | mode & 1;
      continue;
    }
    if (!skipToNextSelector) if (mode & 4) {
      if (mode = 2 | mode & 1, current !== "" && !hasTagAndTypeMatch(tNode, current, isProjectionMode) || current === "" && selector.length === 1) {
        if (isPositive(mode)) return false;
        skipToNextSelector = true;
      }
    } else if (mode & 8) {
      if (nodeAttrs === null || !isCssClassMatching(tNode, nodeAttrs, current, isProjectionMode)) {
        if (isPositive(mode)) return false;
        skipToNextSelector = true;
      }
    } else {
      let selectorAttrValue = selector[++i], attrIndexInNode = findAttrIndexInNode(current, nodeAttrs, isInlineTemplate(tNode), isProjectionMode);
      if (attrIndexInNode === -1) {
        if (isPositive(mode)) return false;
        skipToNextSelector = true;
        continue;
      }
      if (selectorAttrValue !== "") {
        let nodeAttrValue;
        if (attrIndexInNode > nameOnlyMarkerIdx ? nodeAttrValue = "" : nodeAttrValue = nodeAttrs[attrIndexInNode + 1].toLowerCase(), mode & 2 && selectorAttrValue !== nodeAttrValue) {
          if (isPositive(mode)) return false;
          skipToNextSelector = true;
        }
      }
    }
  }
  return isPositive(mode) || skipToNextSelector;
}
function isPositive(mode) {
  return (mode & 1) === 0;
}
function findAttrIndexInNode(name, attrs, isInlineTemplate2, isProjectionMode) {
  if (attrs === null) return -1;
  let i = 0;
  if (isProjectionMode || !isInlineTemplate2) {
    let bindingsMode = false;
    for (; i < attrs.length; ) {
      let maybeAttrName = attrs[i];
      if (maybeAttrName === name) return i;
      if (maybeAttrName === 3 || maybeAttrName === 6) bindingsMode = true;
      else if (maybeAttrName === 1 || maybeAttrName === 2) {
        let value = attrs[++i];
        for (; typeof value == "string"; ) value = attrs[++i];
        continue;
      } else {
        if (maybeAttrName === 4) break;
        if (maybeAttrName === 0) {
          i += 4;
          continue;
        }
      }
      i += bindingsMode ? 1 : 2;
    }
    return -1;
  } else return matchTemplateAttribute(attrs, name);
}
function isNodeMatchingSelectorList(tNode, selector, isProjectionMode = false) {
  for (let i = 0; i < selector.length; i++) if (isNodeMatchingSelector(tNode, selector[i], isProjectionMode)) return true;
  return false;
}
function getProjectAsAttrValue(tNode) {
  let nodeAttrs = tNode.attrs;
  if (nodeAttrs != null) {
    let ngProjectAsAttrIdx = nodeAttrs.indexOf(5);
    if ((ngProjectAsAttrIdx & 1) === 0) return nodeAttrs[ngProjectAsAttrIdx + 1];
  }
  return null;
}
function getNameOnlyMarkerIndex(nodeAttrs) {
  for (let i = 0; i < nodeAttrs.length; i++) {
    let nodeAttr = nodeAttrs[i];
    if (isNameOnlyAttributeMarker(nodeAttr)) return i;
  }
  return nodeAttrs.length;
}
function matchTemplateAttribute(attrs, name) {
  let i = attrs.indexOf(4);
  if (i > -1) for (i++; i < attrs.length; ) {
    let attr = attrs[i];
    if (typeof attr == "number") return -1;
    if (attr === name) return i;
    i++;
  }
  return -1;
}
function isSelectorInSelectorList(selector, list) {
  selectorListLoop: for (let i = 0; i < list.length; i++) {
    let currentSelectorInList = list[i];
    if (selector.length === currentSelectorInList.length) {
      for (let j = 0; j < selector.length; j++) if (selector[j] !== currentSelectorInList[j]) continue selectorListLoop;
      return true;
    }
  }
  return false;
}
function maybeWrapInNotSelector(isNegativeMode, chunk) {
  return isNegativeMode ? ":not(" + chunk.trim() + ")" : chunk;
}
function stringifyCSSSelector(selector) {
  let result = selector[0], i = 1, mode = 2, currentChunk = "", isNegativeMode = false;
  for (; i < selector.length; ) {
    let valueOrMarker = selector[i];
    if (typeof valueOrMarker == "string") if (mode & 2) {
      let attrValue = selector[++i];
      currentChunk += "[" + valueOrMarker + (attrValue.length > 0 ? '="' + attrValue + '"' : "") + "]";
    } else mode & 8 ? currentChunk += "." + valueOrMarker : mode & 4 && (currentChunk += " " + valueOrMarker);
    else currentChunk !== "" && !isPositive(valueOrMarker) && (result += maybeWrapInNotSelector(isNegativeMode, currentChunk), currentChunk = ""), mode = valueOrMarker, isNegativeMode = isNegativeMode || !isPositive(mode);
    i++;
  }
  return currentChunk !== "" && (result += maybeWrapInNotSelector(isNegativeMode, currentChunk)), result;
}
function stringifyCSSSelectorList(selectorList) {
  return selectorList.map(stringifyCSSSelector).join(",");
}
function extractAttrsAndClassesFromSelector(selector) {
  let attrs = [], classes = [], i = 1, mode = 2;
  for (; i < selector.length; ) {
    let valueOrMarker = selector[i];
    if (typeof valueOrMarker == "string") mode === 2 ? valueOrMarker !== "" && attrs.push(valueOrMarker, selector[++i]) : mode === 8 && classes.push(valueOrMarker);
    else {
      if (!isPositive(mode)) break;
      mode = valueOrMarker;
    }
    i++;
  }
  return classes.length && attrs.push(1, ...classes), attrs;
}
var NO_CHANGE = {}, RendererStyleFlags2 = (function(RendererStyleFlags22) {
  return RendererStyleFlags22[RendererStyleFlags22.Important = 1] = "Important", RendererStyleFlags22[RendererStyleFlags22.DashCase = 2] = "DashCase", RendererStyleFlags22;
})(RendererStyleFlags2 || {}), _icuContainerIterate;
function icuContainerIterate(tIcuContainerNode, lView) {
  return _icuContainerIterate(tIcuContainerNode, lView);
}
var allLeavingAnimations = /* @__PURE__ */ new Set();
var areAnimationSupported = typeof document < "u" && typeof document?.documentElement?.getAnimations == "function";
var leavingNodes = /* @__PURE__ */ new WeakMap();
function getDeclarationView(lView) {
  return lView ? lView[DECLARATION_VIEW] ?? lView : null;
}
var reusedNodes = /* @__PURE__ */ new WeakSet();
function cancelLeavingNodes(tNode, newElement, newLView) {
  let nodes = leavingNodes.get(tNode);
  if (!nodes || nodes.length === 0) return;
  let newParent = newElement.parentNode, prevSibling = newElement.previousSibling, newDeclarationView = getDeclarationView(newLView);
  for (let i = nodes.length - 1; i >= 0; i--) {
    let { el: leavingEl, declarationView: leavingDeclarationView } = nodes[i], leavingParent = leavingEl.parentNode;
    leavingEl === newElement ? (nodes.splice(i, 1), reusedNodes.add(leavingEl), leavingEl.dispatchEvent(new CustomEvent("animationend", { detail: { cancel: true } }))) : prevSibling && leavingEl === prevSibling ? (nodes.splice(i, 1), leavingEl.dispatchEvent(new CustomEvent("animationend", { detail: { cancel: true } })), leavingEl.parentNode?.removeChild(leavingEl)) : leavingParent && newParent && leavingParent !== newParent && (newDeclarationView === null || leavingDeclarationView === null || newDeclarationView === leavingDeclarationView) && (nodes.splice(i, 1), leavingEl.dispatchEvent(new CustomEvent("animationend", { detail: { cancel: true } })), leavingEl.parentNode?.removeChild(leavingEl));
  }
}
function trackLeavingNodes(tNode, el, lView) {
  let declarationView = getDeclarationView(lView), nodes = leavingNodes.get(tNode);
  nodes ? nodes.some((node) => node.el === el) || nodes.push({ el, declarationView }) : leavingNodes.set(tNode, [{ el, declarationView }]);
}
var TracingAction = (function(TracingAction2) {
  return TracingAction2[TracingAction2.CHANGE_DETECTION = 0] = "CHANGE_DETECTION", TracingAction2[TracingAction2.AFTER_NEXT_RENDER = 1] = "AFTER_NEXT_RENDER", TracingAction2;
})(TracingAction || {}), TracingService = new InjectionToken(""), markedFeatures = /* @__PURE__ */ new Set();
function performanceMarkFeature(feature) {
  markedFeatures.has(feature) || (markedFeatures.add(feature), performance?.mark?.("mark_feature_usage", { detail: { feature } }));
}
var AfterRenderManager = (() => {
  class AfterRenderManager2 {
    impl = null;
    execute() {
      this.impl?.execute();
    }
    static \u0275prov = \u0275\u0275defineInjectable({ token: AfterRenderManager2, providedIn: "root", factory: () => new AfterRenderManager2() });
  }
  return AfterRenderManager2;
})(), AFTER_RENDER_PHASES = [0, 1, 2, 3], AfterRenderImpl = (() => {
  class AfterRenderImpl2 {
    ngZone = inject2(NgZone);
    scheduler = inject2(ChangeDetectionScheduler);
    errorHandler = inject2(ErrorHandler, { optional: true });
    sequences = /* @__PURE__ */ new Set();
    deferredRegistrations = /* @__PURE__ */ new Set();
    executing = false;
    constructor() {
      inject2(TracingService, { optional: true });
    }
    execute() {
      let hasSequencesToExecute = this.sequences.size > 0;
      hasSequencesToExecute && profiler(ProfilerEvent.AfterRenderHooksStart), this.executing = true;
      for (let phase of AFTER_RENDER_PHASES) for (let sequence of this.sequences) if (!(sequence.erroredOrDestroyed || !sequence.hooks[phase])) try {
        sequence.pipelinedValue = this.ngZone.runOutsideAngular(() => this.maybeTrace(() => {
          let hookFn = sequence.hooks[phase];
          return hookFn(sequence.pipelinedValue);
        }, sequence.snapshot));
      } catch (err) {
        sequence.erroredOrDestroyed = true, this.errorHandler?.handleError(err);
      }
      this.executing = false;
      for (let sequence of this.sequences) sequence.afterRun(), sequence.once && (this.sequences.delete(sequence), sequence.destroy());
      for (let sequence of this.deferredRegistrations) this.sequences.add(sequence);
      this.deferredRegistrations.size > 0 && this.scheduler.notify(7), this.deferredRegistrations.clear(), hasSequencesToExecute && profiler(ProfilerEvent.AfterRenderHooksEnd);
    }
    register(sequence) {
      let { view } = sequence;
      view !== void 0 ? ((view[AFTER_RENDER_SEQUENCES_TO_ADD] ??= []).push(sequence), markAncestorsForTraversal(view), view[FLAGS] |= 8192) : this.executing ? this.deferredRegistrations.add(sequence) : this.addSequence(sequence);
    }
    addSequence(sequence) {
      this.sequences.add(sequence), this.scheduler.notify(7);
    }
    unregister(sequence) {
      this.executing && this.sequences.has(sequence) ? (sequence.erroredOrDestroyed = true, sequence.pipelinedValue = void 0, sequence.once = true) : (this.sequences.delete(sequence), this.deferredRegistrations.delete(sequence));
    }
    maybeTrace(fn, snapshot) {
      return snapshot ? snapshot.run(TracingAction.AFTER_NEXT_RENDER, fn) : fn();
    }
    static \u0275prov = \u0275\u0275defineInjectable({ token: AfterRenderImpl2, providedIn: "root", factory: () => new AfterRenderImpl2() });
  }
  return AfterRenderImpl2;
})(), AfterRenderSequence = class {
  impl;
  hooks;
  view;
  once;
  snapshot;
  erroredOrDestroyed = false;
  pipelinedValue = void 0;
  unregisterOnDestroy;
  constructor(impl, hooks, view, once, destroyRef, snapshot = null) {
    this.impl = impl, this.hooks = hooks, this.view = view, this.once = once, this.snapshot = snapshot, this.unregisterOnDestroy = destroyRef?.onDestroy(() => this.destroy());
  }
  afterRun() {
    this.erroredOrDestroyed = false, this.pipelinedValue = void 0, this.snapshot?.dispose(), this.snapshot = null;
  }
  destroy() {
    this.impl.unregister(this), this.unregisterOnDestroy?.();
    let scheduled2 = this.view?.[AFTER_RENDER_SEQUENCES_TO_ADD];
    scheduled2 && (this.view[AFTER_RENDER_SEQUENCES_TO_ADD] = scheduled2.filter((s) => s !== this));
  }
};
function afterNextRender(callbackOrSpec, options) {
  let injector = options?.injector ?? inject2(Injector);
  return performanceMarkFeature("NgAfterNextRender"), afterEveryRenderImpl(callbackOrSpec, injector, options, true);
}
function getHooks(callbackOrSpec) {
  return callbackOrSpec instanceof Function ? [void 0, void 0, callbackOrSpec, void 0] : [callbackOrSpec.earlyRead, callbackOrSpec.write, callbackOrSpec.mixedReadWrite, callbackOrSpec.read];
}
function afterEveryRenderImpl(callbackOrSpec, injector, options, once) {
  let manager = injector.get(AfterRenderManager);
  manager.impl ??= injector.get(AfterRenderImpl);
  let tracing = injector.get(TracingService, null, { optional: true }), destroyRef = options?.manualCleanup !== true ? injector.get(DestroyRef) : null, viewContext = injector.get(ViewContext, null, { optional: true }), sequence = new AfterRenderSequence(manager.impl, getHooks(callbackOrSpec), viewContext?.view, once, destroyRef, tracing?.snapshot(null));
  return manager.impl.register(sequence), sequence;
}
var ANIMATION_QUEUE = new InjectionToken("", { factory: () => {
  let injector = inject2(EnvironmentInjector), queue = /* @__PURE__ */ new Set();
  return injector.onDestroy(() => queue.clear()), { queue, isScheduled: false, scheduler: null, injector };
} });
function addToAnimationQueue(injector, animationFns, animationData) {
  let animationQueue = injector.get(ANIMATION_QUEUE);
  if (Array.isArray(animationFns)) for (let animateFn of animationFns) animationQueue.queue.add(animateFn), animationData?.detachedLeaveAnimationFns?.push(animateFn);
  else animationQueue.queue.add(animationFns), animationData?.detachedLeaveAnimationFns?.push(animationFns);
  animationQueue.scheduler && animationQueue.scheduler(injector);
}
function removeAnimationsFromQueue(injector, animationFns) {
  let animationQueue = injector.get(ANIMATION_QUEUE);
  if (Array.isArray(animationFns)) for (let animateFn of animationFns) animationQueue.queue.delete(animateFn);
  else animationQueue.queue.delete(animationFns);
}
function removeFromAnimationQueue(injector, animationData) {
  let animationQueue = injector.get(ANIMATION_QUEUE);
  if (animationData.detachedLeaveAnimationFns) {
    for (let animationFn of animationData.detachedLeaveAnimationFns) animationQueue.queue.delete(animationFn);
    animationData.detachedLeaveAnimationFns = void 0;
  }
}
function queueEnterAnimations(injector, enterAnimations) {
  for (let [_, nodeAnimations] of enterAnimations) addToAnimationQueue(injector, nodeAnimations.animateFns);
}
function maybeQueueEnterAnimation(parentLView, parent, tNode, injector) {
  let enterAnimations = parentLView?.[ANIMATIONS]?.enter;
  parent !== null && enterAnimations && enterAnimations.has(tNode.index) && queueEnterAnimations(injector, enterAnimations);
}
function runLeaveAnimationsWithCallback(lView, tNode, injector, callback) {
  try {
    injector.get(INJECTOR$1);
  } catch {
    return callback(false);
  }
  let animations = lView ? lView[ANIMATIONS] ??= {} : void 0;
  animations?.enter?.has(tNode.index) && removeAnimationsFromQueue(injector, animations.enter.get(tNode.index).animateFns);
  let nodesWithExitAnimations = aggregateDescendantAnimations(lView, tNode, animations);
  if (nodesWithExitAnimations.size === 0 && !(lView ? hasNestedViewAnimations(lView, tNode) : false)) return callback(false);
  lView && allLeavingAnimations.add(lView[ID]), addToAnimationQueue(injector, () => executeLeaveAnimations(lView, tNode, animations, nodesWithExitAnimations, callback), animations);
}
function aggregateDescendantAnimations(lView, tNode, animations) {
  let nodesWithExitAnimations = /* @__PURE__ */ new Map(), leaveAnimations = animations?.leave;
  if (leaveAnimations && leaveAnimations.has(tNode.index) && nodesWithExitAnimations.set(tNode.index, leaveAnimations.get(tNode.index)), lView && leaveAnimations) for (let [index, animationData] of leaveAnimations) {
    if (nodesWithExitAnimations.has(index)) continue;
    let parent = lView[TVIEW].data[index].parent;
    for (; parent; ) {
      if (parent === tNode) {
        nodesWithExitAnimations.set(index, animationData);
        break;
      }
      parent = parent.parent;
    }
  }
  return nodesWithExitAnimations;
}
function executeLeaveAnimations(lView, tNode, animations, nodesWithExitAnimations, callback) {
  let runningAnimations = [];
  if (animations && animations.leave) for (let [index] of nodesWithExitAnimations) {
    if (!animations.leave.has(index)) continue;
    let currentAnimationData = animations.leave.get(index);
    for (let animationFn of currentAnimationData.animateFns) {
      let { promise } = animationFn();
      runningAnimations.push(promise);
    }
    animations.detachedLeaveAnimationFns = void 0;
  }
  if (lView && collectNestedViewAnimations(lView, tNode, runningAnimations), runningAnimations.length > 0) {
    let currentAnimations = animations || lView?.[ANIMATIONS];
    if (currentAnimations) {
      let prevRunning = currentAnimations.running;
      prevRunning && runningAnimations.push(prevRunning), currentAnimations.running = Promise.allSettled(runningAnimations), runAfterLeaveAnimations(lView, currentAnimations.running, callback);
    } else Promise.allSettled(runningAnimations).then(() => {
      lView && allLeavingAnimations.delete(lView[ID]), callback(true);
    });
  } else lView && allLeavingAnimations.delete(lView[ID]), callback(false);
}
function hasNestedViewAnimations(lView, tNode) {
  if (tNode.type & 12) {
    let lContainer = lView[tNode.index];
    if (isLContainer(lContainer)) for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
      let subView = lContainer[i];
      if (subView[TVIEW].type === 2 && hasViewLeaveAnimations(subView)) return true;
    }
  }
  let child = tNode.child;
  for (; child; ) {
    if (hasNestedViewAnimations(lView, child)) return true;
    child = child.next;
  }
  return false;
}
function hasViewLeaveAnimations(view) {
  let animations = view[ANIMATIONS];
  if (animations?.leave && animations.leave.size > 0) return true;
  let child = view[TVIEW].firstChild;
  for (; child; ) {
    if (hasNestedViewAnimations(view, child)) return true;
    child = child.next;
  }
  return false;
}
function collectNestedViewAnimations(lView, tNode, collectedPromises) {
  if (tNode.type & 12) {
    let lContainer = lView[tNode.index];
    if (isLContainer(lContainer)) for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
      let subView = lContainer[i];
      subView[TVIEW].type === 2 && collectAllViewLeaveAnimations(subView, collectedPromises);
    }
  }
  let child = tNode.child;
  for (; child; ) collectNestedViewAnimations(lView, child, collectedPromises), child = child.next;
}
function collectAllViewLeaveAnimations(view, collectedPromises) {
  let animations = view[ANIMATIONS];
  if (animations && animations.leave) for (let animationData of animations.leave.values()) for (let animationFn of animationData.animateFns) {
    let { promise } = animationFn();
    collectedPromises.push(promise);
  }
  let child = view[TVIEW].firstChild;
  for (; child; ) collectNestedViewAnimations(view, child, collectedPromises), child = child.next;
}
function runAfterLeaveAnimations(lView, runningAnimations, callback) {
  runningAnimations.then(() => {
    lView[ANIMATIONS]?.running === runningAnimations && (lView[ANIMATIONS].running = void 0, allLeavingAnimations.delete(lView[ID])), callback(true);
  });
}
function initViewDetachAnimations(view) {
  let animations = view[ANIMATIONS] ??= {};
  animations.detachedLeaveAnimationFns = [];
  let child = view[TVIEW].firstChild;
  for (; child; ) initNestedViewDetachAnimations(view, child), child = child.next;
}
function initNestedViewDetachAnimations(lView, tNode) {
  if (tNode.type & 12) {
    let lContainer = lView[tNode.index];
    if (isLContainer(lContainer)) for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
      let subView = lContainer[i];
      subView[TVIEW].type === 2 && initViewDetachAnimations(subView);
    }
  }
  let child = tNode.child;
  for (; child; ) initNestedViewDetachAnimations(lView, child), child = child.next;
}
function clearViewDetachAnimations(view) {
  let animations = view[ANIMATIONS];
  if (animations && animations.detachedLeaveAnimationFns && animations.detachedLeaveAnimationFns.length > 0) {
    let injector = view[INJECTOR];
    removeFromAnimationQueue(injector, animations), allLeavingAnimations.delete(view[ID]), animations.detachedLeaveAnimationFns = void 0;
  } else animations && (animations.detachedLeaveAnimationFns = void 0);
  let child = view[TVIEW].firstChild;
  for (; child; ) clearNestedViewDetachAnimations(view, child), child = child.next;
}
function clearNestedViewDetachAnimations(lView, tNode) {
  if (tNode.type & 12) {
    let lContainer = lView[tNode.index];
    if (isLContainer(lContainer)) for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
      let subView = lContainer[i];
      subView[TVIEW].type === 2 && clearViewDetachAnimations(subView);
    }
  }
  let child = tNode.child;
  for (; child; ) clearNestedViewDetachAnimations(lView, child), child = child.next;
}
function applyToElementOrContainer(action, renderer, injector, parent, lNodeToHandle, tNode, beforeNode, parentLView) {
  if (lNodeToHandle != null) {
    let lContainer, isComponent = false;
    isLContainer(lNodeToHandle) ? lContainer = lNodeToHandle : isLView(lNodeToHandle) && (isComponent = true, lNodeToHandle = lNodeToHandle[HOST]);
    let rNode = unwrapRNode(lNodeToHandle);
    action === 0 && parent !== null ? (maybeQueueEnterAnimation(parentLView, parent, tNode, injector), beforeNode == null ? nativeAppendChild(renderer, parent, rNode) : nativeInsertBefore(renderer, parent, rNode, beforeNode || null, true)) : action === 1 && parent !== null ? (nativeInsertBefore(renderer, parent, rNode, beforeNode || null, true), cancelLeavingNodes(tNode, rNode, parentLView), reusedNodes.has(rNode) || maybeQueueEnterAnimation(parentLView, parent, tNode, injector)) : action === 2 ? (parentLView?.[ANIMATIONS]?.leave?.has(tNode.index) && trackLeavingNodes(tNode, rNode, parentLView), reusedNodes.delete(rNode), runLeaveAnimationsWithCallback(parentLView, tNode, injector, (nodeHasLeaveAnimations) => {
      if (reusedNodes.has(rNode)) {
        reusedNodes.delete(rNode);
        return;
      }
      nativeRemoveNode(renderer, rNode, isComponent, nodeHasLeaveAnimations);
    })) : action === 3 && (reusedNodes.delete(rNode), runLeaveAnimationsWithCallback(parentLView, tNode, injector, () => {
      renderer.destroyNode(rNode);
    })), lContainer != null && applyContainer(renderer, action, injector, lContainer, tNode, parent, beforeNode);
  }
}
function removeViewFromDOM(tView, lView) {
  detachViewFromDOM(tView, lView), lView[HOST] = null, lView[T_HOST] = null;
}
function addViewToDOM(tView, parentTNode, renderer, lView, parentNativeNode, beforeNode) {
  lView[HOST] = parentNativeNode, lView[T_HOST] = parentTNode, applyView(tView, lView, renderer, 1, parentNativeNode, beforeNode);
}
function detachViewFromDOM(tView, lView) {
  lView[ENVIRONMENT].changeDetectionScheduler?.notify(9), applyView(tView, lView, lView[RENDERER], 2, null, null);
}
function destroyViewTree(rootView) {
  let lViewOrLContainer = rootView[CHILD_HEAD];
  if (!lViewOrLContainer) return cleanUpView(rootView[TVIEW], rootView);
  for (; lViewOrLContainer; ) {
    let next = null;
    if (isLView(lViewOrLContainer)) next = lViewOrLContainer[CHILD_HEAD];
    else {
      let firstView = lViewOrLContainer[CONTAINER_HEADER_OFFSET];
      firstView && (next = firstView);
    }
    if (!next) {
      for (; lViewOrLContainer && !lViewOrLContainer[NEXT] && lViewOrLContainer !== rootView; ) isLView(lViewOrLContainer) && cleanUpView(lViewOrLContainer[TVIEW], lViewOrLContainer), lViewOrLContainer = lViewOrLContainer[PARENT];
      lViewOrLContainer === null && (lViewOrLContainer = rootView), isLView(lViewOrLContainer) && cleanUpView(lViewOrLContainer[TVIEW], lViewOrLContainer), next = lViewOrLContainer && lViewOrLContainer[NEXT];
    }
    lViewOrLContainer = next;
  }
}
function detachMovedView(declarationContainer, lView) {
  let movedViews = declarationContainer[MOVED_VIEWS], declarationViewIndex = movedViews.indexOf(lView);
  movedViews.splice(declarationViewIndex, 1);
}
function destroyLView(tView, lView) {
  if (isDestroyed(lView)) return;
  let renderer = lView[RENDERER];
  renderer.destroyNode && applyView(tView, lView, renderer, 3, null, null), destroyViewTree(lView);
}
function cleanUpView(tView, lView) {
  if (isDestroyed(lView)) return;
  let prevConsumer = setActiveConsumer(null);
  try {
    lView[FLAGS] &= -129, lView[FLAGS] |= 256, lView[REACTIVE_TEMPLATE_CONSUMER] && consumerDestroy(lView[REACTIVE_TEMPLATE_CONSUMER]), executeOnDestroys(tView, lView), processCleanups(tView, lView), lView[TVIEW].type === 1 && lView[RENDERER].destroy();
    let declarationContainer = lView[DECLARATION_LCONTAINER];
    if (declarationContainer !== null && isLContainer(lView[PARENT])) {
      declarationContainer !== lView[PARENT] && detachMovedView(declarationContainer, lView);
      let lQueries = lView[QUERIES];
      lQueries !== null && lQueries.detachView(tView);
    }
    unregisterLView(lView);
  } finally {
    setActiveConsumer(prevConsumer);
  }
}
function processCleanups(tView, lView) {
  let tCleanup = tView.cleanup, lCleanup = lView[CLEANUP];
  if (tCleanup !== null) for (let i = 0; i < tCleanup.length - 1; i += 2) if (typeof tCleanup[i] == "string") {
    let targetIdx = tCleanup[i + 3];
    targetIdx >= 0 ? lCleanup[targetIdx]() : lCleanup[-targetIdx].unsubscribe(), i += 2;
  } else {
    let context3 = lCleanup[tCleanup[i + 1]];
    tCleanup[i].call(context3);
  }
  lCleanup !== null && (lView[CLEANUP] = null);
  let destroyHooks = lView[ON_DESTROY_HOOKS];
  if (destroyHooks !== null) {
    lView[ON_DESTROY_HOOKS] = null;
    for (let i = 0; i < destroyHooks.length; i++) {
      let destroyHooksFn = destroyHooks[i];
      destroyHooksFn();
    }
  }
  let effects = lView[EFFECTS];
  if (effects !== null) {
    lView[EFFECTS] = null;
    for (let effect2 of effects) effect2.destroy();
  }
}
function executeOnDestroys(tView, lView) {
  let destroyHooks;
  if (tView != null && (destroyHooks = tView.destroyHooks) != null) for (let i = 0; i < destroyHooks.length; i += 2) {
    let context3 = lView[destroyHooks[i]];
    if (!(context3 instanceof NodeInjectorFactory)) {
      let toCall = destroyHooks[i + 1];
      if (Array.isArray(toCall)) for (let j = 0; j < toCall.length; j += 2) {
        let callContext = context3[toCall[j]], hook = toCall[j + 1];
        profiler(ProfilerEvent.LifecycleHookStart, callContext, hook);
        try {
          hook.call(callContext);
        } finally {
          profiler(ProfilerEvent.LifecycleHookEnd, callContext, hook);
        }
      }
      else {
        profiler(ProfilerEvent.LifecycleHookStart, context3, toCall);
        try {
          toCall.call(context3);
        } finally {
          profiler(ProfilerEvent.LifecycleHookEnd, context3, toCall);
        }
      }
    }
  }
}
function getParentRElement(tView, tNode, lView) {
  if (tNode === null) throw new RuntimeError(510, false);
  return getClosestRElement(tView, tNode.parent, lView);
}
function getClosestRElement(tView, tNode, lView) {
  let parentTNode = tNode;
  for (; parentTNode !== null && parentTNode.type & 168; ) tNode = parentTNode, parentTNode = tNode.parent;
  if (parentTNode === null) return lView[HOST];
  if (isComponentHost(parentTNode)) {
    let { encapsulation } = tView.data[parentTNode.directiveStart + parentTNode.componentOffset];
    if (encapsulation === ViewEncapsulation.None || encapsulation === ViewEncapsulation.Emulated) return null;
  }
  return getNativeByTNode(parentTNode, lView);
}
function getInsertInFrontOfRNode(parentTNode, currentTNode, lView) {
  return _getInsertInFrontOfRNodeWithI18n(parentTNode, currentTNode, lView);
}
function getInsertInFrontOfRNodeWithNoI18n(parentTNode, currentTNode, lView) {
  return parentTNode.type & 40 ? getNativeByTNode(parentTNode, lView) : null;
}
var _getInsertInFrontOfRNodeWithI18n = getInsertInFrontOfRNodeWithNoI18n, _processI18nInsertBefore;
function appendChild(tView, lView, childRNode, childTNode) {
  let parentRNode = getParentRElement(tView, childTNode, lView), renderer = lView[RENDERER], parentTNode = childTNode.parent || lView[T_HOST], anchorNode = getInsertInFrontOfRNode(parentTNode, childTNode, lView);
  if (parentRNode != null) if (Array.isArray(childRNode)) for (let i = 0; i < childRNode.length; i++) nativeAppendOrInsertBefore(renderer, parentRNode, childRNode[i], anchorNode, false);
  else nativeAppendOrInsertBefore(renderer, parentRNode, childRNode, anchorNode, false);
  _processI18nInsertBefore !== void 0 && _processI18nInsertBefore(renderer, childTNode, lView, childRNode, parentRNode);
}
function getFirstNativeNode(lView, tNode) {
  if (tNode !== null) {
    let tNodeType = tNode.type;
    if (tNodeType & 3) return getNativeByTNode(tNode, lView);
    if (tNodeType & 4) return getBeforeNodeForView(-1, lView[tNode.index]);
    if (tNodeType & 8) {
      let elIcuContainerChild = tNode.child;
      if (elIcuContainerChild !== null) return getFirstNativeNode(lView, elIcuContainerChild);
      {
        let rNodeOrLContainer = lView[tNode.index];
        return isLContainer(rNodeOrLContainer) ? getBeforeNodeForView(-1, rNodeOrLContainer) : unwrapRNode(rNodeOrLContainer);
      }
    } else {
      if (tNodeType & 128) return getFirstNativeNode(lView, tNode.next);
      if (tNodeType & 32) return icuContainerIterate(tNode, lView)() || unwrapRNode(lView[tNode.index]);
      {
        let projectionNodes = getProjectionNodes(lView, tNode);
        if (projectionNodes !== null) {
          if (Array.isArray(projectionNodes)) return projectionNodes[0];
          let parentView = getLViewParent(lView[DECLARATION_COMPONENT_VIEW]);
          return getFirstNativeNode(parentView, projectionNodes);
        } else return getFirstNativeNode(lView, tNode.next);
      }
    }
  }
  return null;
}
function getProjectionNodes(lView, tNode) {
  if (tNode !== null) {
    let componentHost = lView[DECLARATION_COMPONENT_VIEW][T_HOST], slotIdx = tNode.projection;
    return componentHost.projection[slotIdx];
  }
  return null;
}
function getBeforeNodeForView(viewIndexInContainer, lContainer) {
  let nextViewIndex = CONTAINER_HEADER_OFFSET + viewIndexInContainer + 1;
  if (nextViewIndex < lContainer.length) {
    let lView = lContainer[nextViewIndex], firstTNodeOfView = lView[TVIEW].firstChild;
    if (firstTNodeOfView !== null) return getFirstNativeNode(lView, firstTNodeOfView);
  }
  return lContainer[NATIVE];
}
function applyNodes(renderer, action, tNode, lView, parentRElement, beforeNode, isProjection) {
  for (; tNode != null; ) {
    let injector = lView[INJECTOR];
    if (tNode.type === 128) {
      tNode = tNode.next;
      continue;
    }
    let rawSlotValue = lView[tNode.index], tNodeType = tNode.type;
    if (isProjection && action === 0 && (rawSlotValue && attachPatchData(unwrapRNode(rawSlotValue), lView), tNode.flags |= 2), !isDetachedByI18n(tNode)) if (tNodeType & 8) applyNodes(renderer, action, tNode.child, lView, parentRElement, beforeNode, false), applyToElementOrContainer(action, renderer, injector, parentRElement, rawSlotValue, tNode, beforeNode, lView);
    else if (tNodeType & 32) {
      let nextRNode = icuContainerIterate(tNode, lView), rNode;
      for (; rNode = nextRNode(); ) applyToElementOrContainer(action, renderer, injector, parentRElement, rNode, tNode, beforeNode, lView);
      applyToElementOrContainer(action, renderer, injector, parentRElement, rawSlotValue, tNode, beforeNode, lView);
    } else tNodeType & 16 ? applyProjectionRecursive(renderer, action, lView, tNode, parentRElement, beforeNode) : applyToElementOrContainer(action, renderer, injector, parentRElement, rawSlotValue, tNode, beforeNode, lView);
    tNode = isProjection ? tNode.projectionNext : tNode.next;
  }
}
function applyView(tView, lView, renderer, action, parentRElement, beforeNode) {
  tView.type === 3 ? applyForeignNodes(renderer, action, lView, parentRElement, beforeNode) : applyNodes(renderer, action, tView.firstChild, lView, parentRElement, beforeNode, false);
}
function applyForeignNodes(renderer, action, lView, parent, beforeNode) {
  let headTNode = lView[TVIEW].firstChild, tailTNode = headTNode.next, head = unwrapRNode(lView[headTNode.index]), tail = unwrapRNode(lView[tailTNode.index]), fragmentSlotIndex = tailTNode.index + 1, fragment = lView[fragmentSlotIndex];
  if (action === 1 || action === 0) parent !== null && (fragment && fragment.hasChildNodes() ? nativeInsertBefore(renderer, parent, fragment, beforeNode, true) : (nativeInsertBefore(renderer, parent, head, beforeNode, true), nativeInsertBefore(renderer, parent, tail, beforeNode, true)));
  else if (action === 2) {
    if (fragment || (fragment = document.createDocumentFragment(), lView[fragmentSlotIndex] = fragment), head && head.parentNode === fragment) return;
    let current = head;
    for (; current !== null; ) {
      let next = current.nextSibling;
      if (fragment.appendChild(current), current === tail) break;
      current = next;
    }
  }
}
function applyProjection(tView, lView, tProjectionNode) {
  let renderer = lView[RENDERER], parentRNode = getParentRElement(tView, tProjectionNode, lView), parentTNode = tProjectionNode.parent || lView[T_HOST], beforeNode = getInsertInFrontOfRNode(parentTNode, tProjectionNode, lView);
  applyProjectionRecursive(renderer, 0, lView, tProjectionNode, parentRNode, beforeNode);
}
function applyProjectionRecursive(renderer, action, lView, tProjectionNode, parentRElement, beforeNode) {
  let componentLView = lView[DECLARATION_COMPONENT_VIEW], nodeToProjectOrRNodes = componentLView[T_HOST].projection[tProjectionNode.projection];
  if (Array.isArray(nodeToProjectOrRNodes)) for (let i = 0; i < nodeToProjectOrRNodes.length; i++) {
    let rNode = nodeToProjectOrRNodes[i];
    applyToElementOrContainer(action, renderer, lView[INJECTOR], parentRElement, rNode, tProjectionNode, beforeNode, lView);
  }
  else {
    let nodeToProject = nodeToProjectOrRNodes, projectedComponentLView = componentLView[PARENT];
    hasInSkipHydrationBlockFlag(tProjectionNode) && (nodeToProject.flags |= 128), applyNodes(renderer, action, nodeToProject, projectedComponentLView, parentRElement, beforeNode, true);
  }
}
function applyContainer(renderer, action, injector, lContainer, tNode, parentRElement, beforeNode) {
  let anchor = lContainer[NATIVE], native = unwrapRNode(lContainer);
  if (anchor !== native && applyToElementOrContainer(action, renderer, injector, parentRElement, anchor, tNode, beforeNode), (lContainer[FLAGS] & 4) === 0) for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
    let lView = lContainer[i];
    applyView(lView[TVIEW], lView, renderer, action, parentRElement, anchor);
  }
}
function applyStyling(renderer, isClassBased, rNode, prop, value) {
  if (isClassBased) value ? renderer.addClass(rNode, prop) : renderer.removeClass(rNode, prop);
  else {
    let flags = prop.indexOf("-") === -1 ? void 0 : RendererStyleFlags2.DashCase;
    value == null ? renderer.removeStyle(rNode, prop, flags) : (typeof value == "string" && value.endsWith("!important") && (value = value.slice(0, -10), flags |= RendererStyleFlags2.Important), renderer.setStyle(rNode, prop, value, flags));
  }
}
function createTView(type, declTNode, templateFn, decls, vars, directives, pipes, viewQuery, schemas, constsOrFactory, ssrId) {
  let bindingStartIndex = HEADER_OFFSET + decls, initialViewLength = bindingStartIndex + vars, blueprint = createViewBlueprint(bindingStartIndex, initialViewLength), consts = typeof constsOrFactory == "function" ? constsOrFactory() : constsOrFactory;
  return blueprint[TVIEW] = { type, blueprint, template: templateFn, queries: null, viewQuery, declTNode, data: blueprint.slice().fill(null, bindingStartIndex), bindingStartIndex, expandoStartIndex: initialViewLength, hostBindingOpCodes: null, firstCreatePass: true, firstUpdatePass: true, staticViewQueries: false, staticContentQueries: false, preOrderHooks: null, preOrderCheckHooks: null, contentHooks: null, contentCheckHooks: null, viewHooks: null, viewCheckHooks: null, destroyHooks: null, cleanup: null, contentQueries: null, components: null, directiveRegistry: typeof directives == "function" ? directives() : directives, pipeRegistry: typeof pipes == "function" ? pipes() : pipes, firstChild: null, schemas, consts, incompleteFirstPass: false, ssrId };
}
function createViewBlueprint(bindingStartIndex, initialViewLength) {
  let blueprint = [];
  for (let i = 0; i < initialViewLength; i++) blueprint.push(i < bindingStartIndex ? null : NO_CHANGE);
  return blueprint;
}
function getOrCreateComponentTView(def) {
  let tView = def.tView;
  return tView === null || tView.incompleteFirstPass ? def.tView = createTView(1, null, def.template, def.decls, def.vars, def.directiveDefs, def.pipeDefs, def.viewQuery, def.schemas, def.consts, def.id) : tView;
}
function createLView(parentLView, tView, context3, flags, host, tHostNode, environment, renderer, injector, embeddedViewInjector, hydrationInfo) {
  let lView = tView.blueprint.slice();
  return lView[HOST] = host, lView[FLAGS] = flags | 4 | 128 | 8 | 64 | 1024, (embeddedViewInjector !== null || parentLView && parentLView[FLAGS] & 2048) && (lView[FLAGS] |= 2048), resetPreOrderHookFlags(lView), lView[PARENT] = lView[DECLARATION_VIEW] = parentLView, lView[CONTEXT] = context3, lView[ENVIRONMENT] = environment || parentLView && parentLView[ENVIRONMENT], lView[RENDERER] = renderer || parentLView && parentLView[RENDERER], lView[INJECTOR] = injector || parentLView && parentLView[INJECTOR] || null, lView[T_HOST] = tHostNode, lView[ID] = getUniqueLViewId(), lView[HYDRATION] = hydrationInfo, lView[EMBEDDED_VIEW_INJECTOR] = embeddedViewInjector, lView[DECLARATION_COMPONENT_VIEW] = tView.type == 2 ? parentLView[DECLARATION_COMPONENT_VIEW] : lView, lView;
}
function createComponentLView(lView, hostTNode, def) {
  let native = getNativeByTNode(hostTNode, lView), tView = getOrCreateComponentTView(def), rendererFactory = lView[ENVIRONMENT].rendererFactory, componentView = addToEndOfViewTree(lView, createLView(lView, tView, null, getInitialLViewFlagsFromDef(def), native, hostTNode, null, rendererFactory.createRenderer(native, def), null, null, null));
  return lView[hostTNode.index] = componentView;
}
function getInitialLViewFlagsFromDef(def) {
  let flags = 16;
  return def.signals ? flags = 4096 : def.onPush && (flags = 64), flags;
}
function allocExpando(tView, lView, numSlotsToAlloc, initialValue) {
  if (numSlotsToAlloc === 0) return -1;
  let allocIdx = lView.length;
  for (let i = 0; i < numSlotsToAlloc; i++) lView.push(initialValue), tView.blueprint.push(initialValue), tView.data.push(null);
  return allocIdx;
}
function addToEndOfViewTree(lView, lViewOrLContainer) {
  return lView[CHILD_HEAD] ? lView[CHILD_TAIL][NEXT] = lViewOrLContainer : lView[CHILD_HEAD] = lViewOrLContainer, lView[CHILD_TAIL] = lViewOrLContainer, lViewOrLContainer;
}
function \u0275\u0275advance(delta = 1) {
  selectIndexInternal(getTView(), getLView(), getSelectedIndex() + delta, false);
}
function selectIndexInternal(tView, lView, index, checkNoChangesMode) {
  if (!checkNoChangesMode) if ((lView[FLAGS] & 3) === 3) {
    let preOrderCheckHooks = tView.preOrderCheckHooks;
    preOrderCheckHooks !== null && executeCheckHooks(lView, preOrderCheckHooks, index);
  } else {
    let preOrderHooks = tView.preOrderHooks;
    preOrderHooks !== null && executeInitAndCheckHooks(lView, preOrderHooks, 0, index);
  }
  setSelectedIndex(index);
}
var InputFlags = (function(InputFlags2) {
  return InputFlags2[InputFlags2.None = 0] = "None", InputFlags2[InputFlags2.SignalBased = 1] = "SignalBased", InputFlags2[InputFlags2.HasDecoratorInputTransform = 2] = "HasDecoratorInputTransform", InputFlags2;
})(InputFlags || {});
function writeToDirectiveInput(def, instance, publicName, value) {
  let prevConsumer = setActiveConsumer(null);
  try {
    let [privateName, flags, transform] = def.inputs[publicName], inputSignalNode = null;
    (flags & InputFlags.SignalBased) !== 0 && (inputSignalNode = instance[privateName][SIGNAL]), inputSignalNode !== null && inputSignalNode.transformFn !== void 0 ? value = inputSignalNode.transformFn(value) : transform !== null && (value = transform.call(instance, value)), def.setInput !== null ? def.setInput(instance, inputSignalNode, value, publicName, privateName) : applyValueToInputField(instance, inputSignalNode, privateName, value);
  } finally {
    setActiveConsumer(prevConsumer);
  }
}
function executeTemplate(tView, lView, templateFn, rf, context3) {
  let prevSelectedIndex = getSelectedIndex(), isUpdatePhase = rf & 2;
  try {
    setSelectedIndex(-1), isUpdatePhase && lView.length > HEADER_OFFSET && selectIndexInternal(tView, lView, HEADER_OFFSET, false);
    let preHookType = isUpdatePhase ? ProfilerEvent.TemplateUpdateStart : ProfilerEvent.TemplateCreateStart;
    profiler(preHookType, context3, templateFn), templateFn(rf, context3);
  } finally {
    setSelectedIndex(prevSelectedIndex);
    let postHookType = isUpdatePhase ? ProfilerEvent.TemplateUpdateEnd : ProfilerEvent.TemplateCreateEnd;
    profiler(postHookType, context3, templateFn);
  }
}
function createDirectivesInstances(tView, lView, tNode) {
  instantiateAllDirectives(tView, lView, tNode), (tNode.flags & 64) === 64 && invokeDirectivesHostBindings(tView, lView, tNode);
}
function saveResolvedLocalsInData(viewData, tNode, localRefExtractor = getNativeByTNode) {
  let localNames = tNode.localNames;
  if (localNames !== null) {
    let localIndex = tNode.index + 1;
    for (let i = 0; i < localNames.length; i += 2) {
      let index = localNames[i + 1], value = index === -1 ? localRefExtractor(tNode, viewData) : viewData[index];
      viewData[localIndex++] = value;
    }
  }
}
function locateHostElement(renderer, elementOrSelector, encapsulation, injector) {
  let preserveContent = injector.get(PRESERVE_HOST_CONTENT, PRESERVE_HOST_CONTENT_DEFAULT) || encapsulation === ViewEncapsulation.ShadowDom || encapsulation === ViewEncapsulation.ExperimentalIsolatedShadowDom, rootElement = renderer.selectRootElement(elementOrSelector, preserveContent);
  return applyRootElementTransform(rootElement), rootElement;
}
function applyRootElementTransform(rootElement) {
  _applyRootElementTransformImpl(rootElement);
}
var _applyRootElementTransformImpl = () => null;
function mapPropName(name) {
  return name === "class" ? "className" : name === "for" ? "htmlFor" : name === "formaction" ? "formAction" : name === "innerHtml" ? "innerHTML" : name === "readonly" ? "readOnly" : name === "tabindex" ? "tabIndex" : name;
}
function setPropertyAndInputs(tNode, lView, propName, value, renderer, sanitizer) {
  let tView = lView[TVIEW];
  if (setAllInputsForProperty(tNode, tView, lView, propName, value)) {
    isComponentHost(tNode) && markDirtyIfOnPush(lView, tNode.index);
    return;
  }
  tNode.type & 3 && (propName = mapPropName(propName)), setDomProperty(tNode, lView, propName, value, renderer, sanitizer);
}
function setDomProperty(tNode, lView, propName, value, renderer, sanitizer) {
  if (tNode.type & 3) {
    let element = getNativeByTNode(tNode, lView);
    value = sanitizer != null ? sanitizer(value, tNode.value || "", propName) : value, renderer.setProperty(element, propName, value);
  } else tNode.type & 12;
}
function markDirtyIfOnPush(lView, viewIndex) {
  let childComponentLView = getComponentLViewByIndex(viewIndex, lView);
  childComponentLView[FLAGS] & 16 || (childComponentLView[FLAGS] |= 64);
}
function instantiateAllDirectives(tView, lView, tNode) {
  let start = tNode.directiveStart, end = tNode.directiveEnd;
  isComponentHost(tNode) && createComponentLView(lView, tNode, tView.data[start + tNode.componentOffset]), tView.firstCreatePass || getOrCreateNodeInjectorForNode(tNode, lView);
  let initialInputs = tNode.initialInputs;
  for (let i = start; i < end; i++) {
    let def = tView.data[i], directive = getNodeInjectable(lView, tView, i, tNode);
    if (attachPatchData(directive, lView), initialInputs !== null && setInputsFromAttrs(lView, i - start, directive, def, tNode, initialInputs), isComponentDef(def)) {
      let componentView = getComponentLViewByIndex(tNode.index, lView);
      componentView[CONTEXT] = getNodeInjectable(lView, tView, i, tNode);
    }
  }
}
function invokeDirectivesHostBindings(tView, lView, tNode) {
  let start = tNode.directiveStart, end = tNode.directiveEnd, elementIndex = tNode.index, currentDirectiveIndex = getCurrentDirectiveIndex();
  try {
    setSelectedIndex(elementIndex);
    for (let dirIndex = start; dirIndex < end; dirIndex++) {
      let def = tView.data[dirIndex], directive = lView[dirIndex];
      setCurrentDirectiveIndex(dirIndex), (def.hostBindings !== null || def.hostVars !== 0 || def.hostAttrs !== null) && invokeHostBindingsInCreationMode(def, directive);
    }
  } finally {
    setSelectedIndex(-1), setCurrentDirectiveIndex(currentDirectiveIndex);
  }
}
function invokeHostBindingsInCreationMode(def, directive) {
  def.hostBindings !== null && def.hostBindings(1, directive);
}
function findDirectiveDefMatches(tView, tNode) {
  let registry = tView.directiveRegistry, matches2 = null;
  if (registry) for (let i = 0; i < registry.length; i++) {
    let def = registry[i];
    isNodeMatchingSelectorList(tNode, def.selectors, false) && (matches2 ??= [], isComponentDef(def) ? matches2.unshift(def) : matches2.push(def));
  }
  return matches2;
}
function elementAttributeInternal(tNode, lView, name, value, sanitizer, namespace) {
  let element = getNativeByTNode(tNode, lView);
  setElementAttribute(lView[RENDERER], element, namespace, tNode.value, name, value, sanitizer);
}
function setElementAttribute(renderer, element, namespace, tagName, name, value, sanitizer) {
  if (value == null) sanitizer?.(value, tagName || "", name), renderer.removeAttribute(element, name, namespace);
  else {
    let strValue = sanitizer == null ? renderStringify(value) : sanitizer(value, tagName || "", name);
    renderer.setAttribute(element, name, strValue, namespace);
  }
}
function setInputsFromAttrs(lView, directiveIndex, instance, def, tNode, initialInputData) {
  let initialInputs = initialInputData[directiveIndex];
  if (initialInputs !== null) for (let i = 0; i < initialInputs.length; i += 2) {
    let lookupName = initialInputs[i], value = initialInputs[i + 1];
    writeToDirectiveInput(def, instance, lookupName, value);
  }
}
function elementLikeStartShared(tNode, lView, index, name, locateOrCreateNativeNode) {
  let adjustedIndex = HEADER_OFFSET + index, tView = lView[TVIEW], native = locateOrCreateNativeNode(tView, lView, tNode, name, index);
  lView[adjustedIndex] = native, setCurrentTNode(tNode, true);
  let isElement2 = tNode.type === 2;
  return isElement2 ? (setupStaticAttributes(lView[RENDERER], native, tNode), (getElementDepthCount() === 0 || isDirectiveHost(tNode)) && attachPatchData(native, lView), increaseElementDepthCount()) : attachPatchData(native, lView), wasLastNodeCreated() && (!isElement2 || !isDetachedByI18n(tNode)) && appendChild(tView, lView, native, tNode), tNode;
}
function elementLikeEndShared(tNode) {
  let currentTNode = tNode;
  return isCurrentTNodeParent() ? setCurrentTNodeAsNotParent() : (currentTNode = currentTNode.parent, setCurrentTNode(currentTNode, false)), currentTNode;
}
function handleUncaughtError(lView, error) {
  let injector = lView[INJECTOR];
  if (!injector) return;
  let errorHandler2;
  try {
    errorHandler2 = injector.get(INTERNAL_APPLICATION_ERROR_HANDLER, null);
  } catch {
    errorHandler2 = null;
  }
  errorHandler2?.(error);
}
function setAllInputsForProperty(tNode, tView, lView, publicName, value) {
  let inputs = tNode.inputs?.[publicName], hostDirectiveInputs = tNode.hostDirectiveInputs?.[publicName], hasMatch = false;
  if (hostDirectiveInputs) for (let i = 0; i < hostDirectiveInputs.length; i += 2) {
    let index = hostDirectiveInputs[i], publicName2 = hostDirectiveInputs[i + 1], def = tView.data[index];
    writeToDirectiveInput(def, lView[index], publicName2, value), hasMatch = true;
  }
  if (inputs) for (let index of inputs) {
    let instance = lView[index], def = tView.data[index];
    writeToDirectiveInput(def, instance, publicName, value), hasMatch = true;
  }
  return hasMatch;
}
function renderComponent(hostLView, componentHostIdx) {
  let componentView = getComponentLViewByIndex(componentHostIdx, hostLView), componentTView = componentView[TVIEW];
  syncViewWithBlueprint(componentTView, componentView);
  let hostRNode = componentView[HOST];
  hostRNode !== null && componentView[HYDRATION] === null && (componentView[HYDRATION] = retrieveHydrationInfo(hostRNode, componentView[INJECTOR])), profiler(ProfilerEvent.ComponentStart);
  try {
    renderView(componentTView, componentView, componentView[CONTEXT]);
  } finally {
    profiler(ProfilerEvent.ComponentEnd, componentView[CONTEXT]);
  }
}
function syncViewWithBlueprint(tView, lView) {
  for (let i = lView.length; i < tView.blueprint.length; i++) lView.push(tView.blueprint[i]);
}
function renderView(tView, lView, context3) {
  enterView(lView);
  try {
    let viewQuery = tView.viewQuery;
    viewQuery !== null && executeViewQueryFn(1, viewQuery, context3);
    let templateFn = tView.template;
    templateFn !== null && executeTemplate(tView, lView, templateFn, 1, context3), tView.firstCreatePass && (tView.firstCreatePass = false), lView[QUERIES]?.finishViewCreation(tView), tView.staticContentQueries && refreshContentQueries(tView, lView), tView.staticViewQueries && executeViewQueryFn(2, tView.viewQuery, context3);
    let components = tView.components;
    components !== null && renderChildComponents(lView, components);
  } catch (error) {
    throw tView.firstCreatePass && (tView.incompleteFirstPass = true, tView.firstCreatePass = false), error;
  } finally {
    lView[FLAGS] &= -5, leaveView();
  }
}
function renderChildComponents(hostLView, components) {
  for (let i = 0; i < components.length; i++) renderComponent(hostLView, components[i]);
}
function createAndRenderEmbeddedLView(declarationLView, templateTNode, context3, options) {
  let prevConsumer = setActiveConsumer(null);
  try {
    let embeddedTView = templateTNode.tView, viewFlags = declarationLView[FLAGS] & 4096 ? 4096 : 16, embeddedLView = createLView(declarationLView, embeddedTView, context3, viewFlags, null, templateTNode, null, null, options?.injector ?? null, options?.embeddedViewInjector ?? null, options?.dehydratedView ?? null), declarationLContainer = declarationLView[templateTNode.index];
    embeddedLView[DECLARATION_LCONTAINER] = declarationLContainer;
    let declarationViewLQueries = declarationLView[QUERIES];
    return declarationViewLQueries !== null && (embeddedLView[QUERIES] = declarationViewLQueries.createEmbeddedView(embeddedTView)), renderView(embeddedTView, embeddedLView, context3), embeddedLView;
  } finally {
    setActiveConsumer(prevConsumer);
  }
}
function shouldAddViewToDom(tNode, dehydratedView) {
  return !dehydratedView || dehydratedView.firstChild === null || hasInSkipHydrationBlockFlag(tNode);
}
function collectNativeNodes(tView, lView, tNode, result, isProjection = false) {
  if (tView.type === 3) {
    let headTNode = tView.firstChild, tailTNode = headTNode.next, head = unwrapRNode(lView[headTNode.index]), tail = unwrapRNode(lView[tailTNode.index]), current = head;
    for (; current !== null && (result.push(current), current !== tail); ) current = current.nextSibling;
    return result;
  }
  for (; tNode !== null; ) {
    if (tNode.type === 128) {
      tNode = isProjection ? tNode.projectionNext : tNode.next;
      continue;
    }
    let lNode = lView[tNode.index];
    if (lNode !== null) if (isLContainer(lNode)) {
      let anchor = lNode[NATIVE];
      anchor !== lNode[HOST] && result.push(unwrapRNode(lNode)), lNode[FLAGS] & 4 || collectNativeNodesInLContainer(lNode, result), result.push(anchor);
    } else result.push(unwrapRNode(lNode));
    let tNodeType = tNode.type;
    if (tNodeType & 8) collectNativeNodes(tView, lView, tNode.child, result);
    else if (tNodeType & 32) {
      let nextRNode = icuContainerIterate(tNode, lView), rNode;
      for (; rNode = nextRNode(); ) result.push(rNode);
    } else if (tNodeType & 16) {
      let nodesInSlot = getProjectionNodes(lView, tNode);
      if (Array.isArray(nodesInSlot)) result.push(...nodesInSlot);
      else {
        let parentView = getLViewParent(lView[DECLARATION_COMPONENT_VIEW]);
        collectNativeNodes(parentView[TVIEW], parentView, nodesInSlot, result, true);
      }
    }
    tNode = isProjection ? tNode.projectionNext : tNode.next;
  }
  return result;
}
function collectNativeNodesInLContainer(lContainer, result) {
  for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
    let lViewInAContainer = lContainer[i], lViewFirstChildTNode = lViewInAContainer[TVIEW].firstChild;
    lViewFirstChildTNode !== null && collectNativeNodes(lViewInAContainer[TVIEW], lViewInAContainer, lViewFirstChildTNode, result);
  }
}
function addAfterRenderSequencesForView(lView) {
  if (lView[AFTER_RENDER_SEQUENCES_TO_ADD] !== null) {
    for (let sequence of lView[AFTER_RENDER_SEQUENCES_TO_ADD]) sequence.impl.addSequence(sequence);
    lView[AFTER_RENDER_SEQUENCES_TO_ADD].length = 0;
  }
}
var freeConsumers = [];
function getOrBorrowReactiveLViewConsumer(lView) {
  return lView[REACTIVE_TEMPLATE_CONSUMER] ?? borrowReactiveLViewConsumer(lView);
}
function borrowReactiveLViewConsumer(lView) {
  let consumer = freeConsumers.pop() ?? Object.create(REACTIVE_LVIEW_CONSUMER_NODE);
  return consumer.lView = lView, consumer;
}
function maybeReturnReactiveLViewConsumer(consumer) {
  consumer.lView[REACTIVE_TEMPLATE_CONSUMER] !== consumer && (consumer.lView = null, freeConsumers.push(consumer));
}
var REACTIVE_LVIEW_CONSUMER_NODE = __spreadProps(__spreadValues({}, REACTIVE_NODE), { consumerIsAlwaysLive: true, kind: "template", consumerMarkedDirty: (node) => {
  markAncestorsForTraversal(node.lView);
}, consumerOnSignalRead() {
  this.lView[REACTIVE_TEMPLATE_CONSUMER] = this;
} });
function getOrCreateTemporaryConsumer(lView) {
  let consumer = lView[REACTIVE_TEMPLATE_CONSUMER] ?? Object.create(TEMPORARY_CONSUMER_NODE);
  return consumer.lView = lView, consumer;
}
var TEMPORARY_CONSUMER_NODE = __spreadProps(__spreadValues({}, REACTIVE_NODE), { consumerIsAlwaysLive: true, kind: "template", consumerMarkedDirty: (node) => {
  let parent = getLViewParent(node.lView);
  for (; parent && !viewShouldHaveReactiveConsumer(parent[TVIEW]); ) parent = getLViewParent(parent);
  parent && markViewForRefresh(parent);
}, consumerOnSignalRead() {
  this.lView[REACTIVE_TEMPLATE_CONSUMER] = this;
} });
function viewShouldHaveReactiveConsumer(tView) {
  return tView.type !== 2;
}
function runEffectsInView(view) {
  if (view[EFFECTS] === null) return;
  let tryFlushEffects = true;
  for (; tryFlushEffects; ) {
    let foundDirtyEffect = false;
    for (let effect2 of view[EFFECTS]) if (effect2.dirty && (foundDirtyEffect = true, effect2.zone === null || Zone.current === effect2.zone ? effect2.run() : effect2.zone.run(() => effect2.run()), view[EFFECTS] === null)) return;
    tryFlushEffects = foundDirtyEffect && !!(view[FLAGS] & 8192);
  }
}
var MAXIMUM_REFRESH_RERUNS$1 = 100;
function detectChangesInternal(lView, mode = 0) {
  let rendererFactory = lView[ENVIRONMENT].rendererFactory, checkNoChangesMode = false;
  checkNoChangesMode || rendererFactory.begin?.();
  try {
    detectChangesInViewWhileDirty(lView, mode);
  } finally {
    checkNoChangesMode || rendererFactory.end?.();
  }
}
function detectChangesInViewWhileDirty(lView, mode) {
  let lastIsRefreshingViewsValue = isRefreshingViews();
  try {
    setIsRefreshingViews(true), detectChangesInView(lView, mode);
    let retries = 0;
    for (; requiresRefreshOrTraversal(lView); ) {
      if (retries === MAXIMUM_REFRESH_RERUNS$1) throw new RuntimeError(103, false);
      retries++, detectChangesInView(lView, 1);
    }
  } finally {
    setIsRefreshingViews(lastIsRefreshingViewsValue);
  }
}
function refreshView(tView, lView, templateFn, context3) {
  if (isDestroyed(lView)) return;
  let flags = lView[FLAGS], isInCheckNoChangesPass = false, isInExhaustiveCheckNoChangesPass = false;
  enterView(lView);
  let returnConsumerToPool = true, prevConsumer = null, currentConsumer = null;
  isInCheckNoChangesPass || (viewShouldHaveReactiveConsumer(tView) ? (currentConsumer = getOrBorrowReactiveLViewConsumer(lView), prevConsumer = consumerBeforeComputation(currentConsumer)) : getActiveConsumer() === null ? (returnConsumerToPool = false, currentConsumer = getOrCreateTemporaryConsumer(lView), prevConsumer = consumerBeforeComputation(currentConsumer)) : lView[REACTIVE_TEMPLATE_CONSUMER] && (consumerDestroy(lView[REACTIVE_TEMPLATE_CONSUMER]), lView[REACTIVE_TEMPLATE_CONSUMER] = null));
  try {
    resetPreOrderHookFlags(lView), setBindingIndex(tView.bindingStartIndex), templateFn !== null && executeTemplate(tView, lView, templateFn, 2, context3);
    let hooksInitPhaseCompleted = (flags & 3) === 3;
    if (!isInCheckNoChangesPass) if (hooksInitPhaseCompleted) {
      let preOrderCheckHooks = tView.preOrderCheckHooks;
      preOrderCheckHooks !== null && executeCheckHooks(lView, preOrderCheckHooks, null);
    } else {
      let preOrderHooks = tView.preOrderHooks;
      preOrderHooks !== null && executeInitAndCheckHooks(lView, preOrderHooks, 0, null), incrementInitPhaseFlags(lView, 0);
    }
    if (isInExhaustiveCheckNoChangesPass || markTransplantedViewsForRefresh(lView), runEffectsInView(lView), detectChangesInEmbeddedViews(lView, 0), tView.contentQueries !== null && refreshContentQueries(tView, lView), !isInCheckNoChangesPass) if (hooksInitPhaseCompleted) {
      let contentCheckHooks = tView.contentCheckHooks;
      contentCheckHooks !== null && executeCheckHooks(lView, contentCheckHooks);
    } else {
      let contentHooks = tView.contentHooks;
      contentHooks !== null && executeInitAndCheckHooks(lView, contentHooks, 1), incrementInitPhaseFlags(lView, 1);
    }
    processHostBindingOpCodes(tView, lView);
    let components = tView.components;
    components !== null && detectChangesInChildComponents(lView, components, 0);
    let viewQuery = tView.viewQuery;
    if (viewQuery !== null && executeViewQueryFn(2, viewQuery, context3), !isInCheckNoChangesPass) if (hooksInitPhaseCompleted) {
      let viewCheckHooks = tView.viewCheckHooks;
      viewCheckHooks !== null && executeCheckHooks(lView, viewCheckHooks);
    } else {
      let viewHooks = tView.viewHooks;
      viewHooks !== null && executeInitAndCheckHooks(lView, viewHooks, 2), incrementInitPhaseFlags(lView, 2);
    }
    if (tView.firstUpdatePass === true && (tView.firstUpdatePass = false), lView[EFFECTS_TO_SCHEDULE]) {
      for (let notifyEffect of lView[EFFECTS_TO_SCHEDULE]) notifyEffect();
      lView[EFFECTS_TO_SCHEDULE] = null;
    }
    isInCheckNoChangesPass || (addAfterRenderSequencesForView(lView), lView[FLAGS] &= -73);
  } catch (e) {
    let handled = false, errorToHandle = e, currentLView = lView;
    for (; currentLView !== null; ) {
      if (isLContainer(currentLView)) {
        currentLView = currentLView[PARENT];
        continue;
      }
      let onError = currentLView[ON_ERROR];
      if (onError) try {
        let declarationInstance = lView[DECLARATION_COMPONENT_VIEW][CONTEXT], declarationType = declarationInstance?.constructor, details = { declarationInstance, declarationType, caughtBy: onError };
        onError(encapsulateBoundaryError(errorToHandle), details), handled = true;
        break;
      } catch (boundaryError) {
        errorToHandle = boundaryError;
      }
      currentLView = currentLView[PARENT];
    }
    if (!handled) throw isInCheckNoChangesPass || markAncestorsForTraversal(lView), errorToHandle;
  } finally {
    currentConsumer !== null && (consumerAfterComputation(currentConsumer, prevConsumer), returnConsumerToPool && maybeReturnReactiveLViewConsumer(currentConsumer)), leaveView();
  }
}
function detectChangesInEmbeddedViews(lView, mode) {
  for (let lContainer = getFirstLContainer(lView); lContainer !== null; lContainer = getNextLContainer(lContainer)) for (let i = CONTAINER_HEADER_OFFSET; i < lContainer.length; i++) {
    let embeddedLView = lContainer[i];
    detectChangesInViewIfAttached(embeddedLView, mode);
  }
}
function markTransplantedViewsForRefresh(lView) {
  for (let lContainer = getFirstLContainer(lView); lContainer !== null; lContainer = getNextLContainer(lContainer)) {
    if (!(lContainer[FLAGS] & 2)) continue;
    let movedViews = lContainer[MOVED_VIEWS];
    for (let i = 0; i < movedViews.length; i++) {
      let movedLView = movedViews[i];
      markViewForRefresh(movedLView);
    }
  }
}
function detectChangesInComponent(hostLView, componentHostIdx, mode) {
  profiler(ProfilerEvent.ComponentStart);
  let componentView = getComponentLViewByIndex(componentHostIdx, hostLView);
  try {
    detectChangesInViewIfAttached(componentView, mode);
  } finally {
    profiler(ProfilerEvent.ComponentEnd, componentView[CONTEXT]);
  }
}
function detectChangesInViewIfAttached(lView, mode) {
  viewAttachedToChangeDetector(lView) && detectChangesInView(lView, mode);
}
function detectChangesInView(lView, mode) {
  let tView = lView[TVIEW], flags = lView[FLAGS], consumer = lView[REACTIVE_TEMPLATE_CONSUMER], shouldRefreshView = !!(mode === 0 && flags & 16);
  if (shouldRefreshView ||= !!(flags & 64 && mode === 0), shouldRefreshView ||= !!(flags & 1024), shouldRefreshView ||= !!(consumer?.dirty && consumerPollProducersForChange(consumer)), shouldRefreshView ||= false, consumer && (consumer.dirty = false), lView[FLAGS] &= -9217, shouldRefreshView) refreshView(tView, lView, tView.template, lView[CONTEXT]);
  else if (flags & 8192) {
    let prevConsumer = setActiveConsumer(null);
    try {
      runEffectsInView(lView), detectChangesInEmbeddedViews(lView, 1);
      let components = tView.components;
      components !== null && detectChangesInChildComponents(lView, components, 1), addAfterRenderSequencesForView(lView);
    } finally {
      setActiveConsumer(prevConsumer);
    }
  }
}
function detectChangesInChildComponents(hostLView, components, mode) {
  for (let i = 0; i < components.length; i++) detectChangesInComponent(hostLView, components[i], mode);
}
function processHostBindingOpCodes(tView, lView) {
  let hostBindingOpCodes = tView.hostBindingOpCodes;
  if (hostBindingOpCodes !== null) try {
    for (let i = 0; i < hostBindingOpCodes.length; i++) {
      let opCode = hostBindingOpCodes[i];
      if (opCode < 0) setSelectedIndex(~opCode);
      else {
        let directiveIdx = opCode, bindingRootIndx = hostBindingOpCodes[++i], hostBindingFn = hostBindingOpCodes[++i];
        setBindingRootForHostBindings(bindingRootIndx, directiveIdx);
        let context3 = lView[directiveIdx];
        profiler(ProfilerEvent.HostBindingsUpdateStart, context3);
        try {
          hostBindingFn(2, context3);
        } finally {
          profiler(ProfilerEvent.HostBindingsUpdateEnd, context3);
        }
      }
    }
  } finally {
    setSelectedIndex(-1);
  }
}
function markViewDirty(lView, source) {
  let dirtyBitsToUse = isRefreshingViews() ? 64 : 1088;
  for (lView[ENVIRONMENT].changeDetectionScheduler?.notify(source); lView; ) {
    lView[FLAGS] |= dirtyBitsToUse;
    let parent = getLViewParent(lView);
    if (isRootView(lView) && !parent) return lView;
    lView = parent;
  }
  return null;
}
function createLContainer(hostNative, currentView, native, tNode) {
  return [hostNative, true, 0, currentView, null, tNode, null, native, null, null];
}
function getLViewFromLContainer(lContainer, index) {
  let adjustedIndex = CONTAINER_HEADER_OFFSET + index;
  if (adjustedIndex < lContainer.length) return lContainer[adjustedIndex];
}
function addLViewToLContainer(lContainer, lView, index, addToDOM = true) {
  let tView = lView[TVIEW];
  if (insertView(tView, lView, lContainer, index), addToDOM) {
    let beforeNode = getBeforeNodeForView(index, lContainer), renderer = lView[RENDERER], parentRNode = renderer.parentNode(lContainer[NATIVE]);
    parentRNode !== null && addViewToDOM(tView, lContainer[T_HOST], renderer, lView, parentRNode, beforeNode);
  }
  let hydrationInfo = lView[HYDRATION];
  hydrationInfo !== null && hydrationInfo.firstChild !== null && (hydrationInfo.firstChild = null);
}
function removeLViewFromLContainer(lContainer, index) {
  let lView = detachView(lContainer, index);
  return lView !== void 0 && destroyLView(lView[TVIEW], lView), lView;
}
function detachView(lContainer, removeIndex) {
  if (lContainer.length <= CONTAINER_HEADER_OFFSET) return;
  let indexInContainer = CONTAINER_HEADER_OFFSET + removeIndex, viewToDetach = lContainer[indexInContainer];
  if (viewToDetach) {
    let declarationLContainer = viewToDetach[DECLARATION_LCONTAINER];
    declarationLContainer !== null && declarationLContainer !== lContainer && detachMovedView(declarationLContainer, viewToDetach), removeIndex > 0 && (lContainer[indexInContainer - 1][NEXT] = viewToDetach[NEXT]);
    let removedLView = removeFromArray(lContainer, CONTAINER_HEADER_OFFSET + removeIndex);
    removeViewFromDOM(viewToDetach[TVIEW], viewToDetach);
    let lQueries = removedLView[QUERIES];
    lQueries !== null && lQueries.detachView(removedLView[TVIEW]), viewToDetach[PARENT] = null, viewToDetach[NEXT] = null, viewToDetach[FLAGS] &= -129;
  }
  return viewToDetach;
}
function insertView(tView, lView, lContainer, index) {
  let indexInContainer = CONTAINER_HEADER_OFFSET + index, containerLength = lContainer.length;
  index > 0 && (lContainer[indexInContainer - 1][NEXT] = lView), index < containerLength - CONTAINER_HEADER_OFFSET ? (lView[NEXT] = lContainer[indexInContainer], addToArray(lContainer, CONTAINER_HEADER_OFFSET + index, lView)) : (lContainer.push(lView), lView[NEXT] = null), lView[PARENT] = lContainer;
  let declarationLContainer = lView[DECLARATION_LCONTAINER];
  declarationLContainer !== null && lContainer !== declarationLContainer && trackMovedView(declarationLContainer, lView);
  let lQueries = lView[QUERIES];
  lQueries !== null && lQueries.insertView(tView), updateAncestorTraversalFlagsOnAttach(lView), lView[FLAGS] |= 128;
}
function trackMovedView(declarationContainer, lView) {
  let movedViews = declarationContainer[MOVED_VIEWS], parent = lView[PARENT];
  if (isLView(parent)) declarationContainer[FLAGS] |= 2;
  else {
    let insertedComponentLView = parent[PARENT][DECLARATION_COMPONENT_VIEW];
    lView[DECLARATION_COMPONENT_VIEW] !== insertedComponentLView && (declarationContainer[FLAGS] |= 2);
  }
  movedViews === null ? declarationContainer[MOVED_VIEWS] = [lView] : movedViews.push(lView);
}
var ViewRef = class {
  _lView;
  _cdRefInjectingView;
  _appRef = null;
  _attachedToViewContainer = false;
  exhaustive;
  get rootNodes() {
    let lView = this._lView, tView = lView[TVIEW];
    return collectNativeNodes(tView, lView, tView.firstChild, []);
  }
  constructor(_lView, _cdRefInjectingView) {
    this._lView = _lView, this._cdRefInjectingView = _cdRefInjectingView;
  }
  get context() {
    return this._lView[CONTEXT];
  }
  set context(value) {
    this._lView[CONTEXT] = value;
  }
  get destroyed() {
    return isDestroyed(this._lView);
  }
  destroy() {
    if (this._appRef) this._appRef.detachView(this);
    else if (this._attachedToViewContainer) {
      let parent = this._lView[PARENT];
      if (isLContainer(parent)) {
        let viewRefs = parent[VIEW_REFS], index = viewRefs ? viewRefs.indexOf(this) : -1;
        index > -1 && (detachView(parent, index), removeFromArray(viewRefs, index));
      }
      this._attachedToViewContainer = false;
    }
    destroyLView(this._lView[TVIEW], this._lView);
  }
  onDestroy(callback) {
    storeLViewOnDestroy(this._lView, callback);
  }
  markForCheck() {
    markViewDirty(this._cdRefInjectingView || this._lView, 4);
  }
  detach() {
    this._lView[FLAGS] &= -129;
  }
  reattach() {
    updateAncestorTraversalFlagsOnAttach(this._lView), this._lView[FLAGS] |= 128;
  }
  detectChanges() {
    this._lView[FLAGS] |= 1024, detectChangesInternal(this._lView);
  }
  checkNoChanges() {
  }
  attachToViewContainerRef() {
    if (this._appRef) throw new RuntimeError(902, false);
    this._attachedToViewContainer = true;
  }
  detachFromAppRef() {
    this._appRef = null;
    let isRoot = isRootView(this._lView), declarationContainer = this._lView[DECLARATION_LCONTAINER];
    declarationContainer !== null && !isRoot && detachMovedView(declarationContainer, this._lView), detachViewFromDOM(this._lView[TVIEW], this._lView);
  }
  attachToAppRef(appRef) {
    if (this._attachedToViewContainer) throw new RuntimeError(902, false);
    this._appRef = appRef;
    let isRoot = isRootView(this._lView), declarationContainer = this._lView[DECLARATION_LCONTAINER];
    declarationContainer !== null && !isRoot && trackMovedView(declarationContainer, this._lView), updateAncestorTraversalFlagsOnAttach(this._lView);
  }
};
var TemplateRef = /* @__PURE__ */ (() => {
  class TemplateRef2 {
    _declarationLView;
    _declarationTContainer;
    elementRef;
    static __NG_ELEMENT_ID__ = injectTemplateRef;
    constructor(_declarationLView, _declarationTContainer, elementRef) {
      this._declarationLView = _declarationLView, this._declarationTContainer = _declarationTContainer, this.elementRef = elementRef;
    }
    get ssrId() {
      return this._declarationTContainer.tView?.ssrId || null;
    }
    createEmbeddedView(context3, injector) {
      return this.createEmbeddedViewImpl(context3, injector);
    }
    createEmbeddedViewImpl(context3, injector, dehydratedView) {
      let embeddedLView = createAndRenderEmbeddedLView(this._declarationLView, this._declarationTContainer, context3, { embeddedViewInjector: injector, dehydratedView });
      return new ViewRef(embeddedLView);
    }
  }
  return TemplateRef2;
})();
function injectTemplateRef() {
  return createTemplateRef(getCurrentTNode(), getLView());
}
function createTemplateRef(hostTNode, hostLView) {
  return hostTNode.type & 4 ? new TemplateRef(hostLView, hostTNode, createElementRef(hostTNode, hostLView)) : null;
}
function getOrCreateTNode(tView, index, type, name, attrs) {
  let tNode = tView.data[index];
  if (tNode === null) tNode = createTNodeAtIndex(tView, index, type, name, attrs), isInI18nBlock() && (tNode.flags |= 32);
  else if (tNode.type & 64) {
    tNode.type = type, tNode.value = name, tNode.attrs = attrs;
    let parent = getCurrentParentTNode();
    tNode.injectorIndex = parent === null ? -1 : parent.injectorIndex;
  }
  return setCurrentTNode(tNode, true), tNode;
}
function createTNodeAtIndex(tView, index, type, name, attrs) {
  let currentTNode = getCurrentTNodePlaceholderOk(), isParent = isCurrentTNodeParent(), parent = isParent ? currentTNode : currentTNode && currentTNode.parent, tNode = tView.data[index] = createTNode(tView, parent, type, index, name, attrs);
  return linkTNodeInTView(tView, tNode, currentTNode, isParent), tNode;
}
function linkTNodeInTView(tView, tNode, currentTNode, isParent) {
  tView.firstChild === null && (tView.firstChild = tNode), currentTNode !== null && (isParent ? currentTNode.child == null && tNode.parent !== null && (currentTNode.child = tNode) : currentTNode.next === null && (currentTNode.next = tNode, tNode.prev = currentTNode));
}
function createTNode(tView, tParent, type, index, value, attrs) {
  let injectorIndex = tParent ? tParent.injectorIndex : -1, flags = 0;
  return isInSkipHydrationBlock() && (flags |= 128), { type, index, insertBeforeIndex: null, injectorIndex, directiveStart: -1, directiveEnd: -1, directiveStylingLast: -1, componentOffset: -1, controlDirectiveIndex: -1, customControlIndex: -1, propertyBindings: null, flags, providerIndexes: 0, value, namespace: getNamespace(), attrs, mergedAttrs: null, localNames: null, initialInputs: null, inputs: null, hostDirectiveInputs: null, outputs: null, hostDirectiveOutputs: null, directiveToIndex: null, tView: null, next: null, prev: null, projectionNext: null, child: null, parent: tParent, projection: null, styles: null, stylesWithoutHost: null, residualStyles: void 0, classes: null, classesWithoutHost: null, residualClasses: void 0, classBindings: 0, styleBindings: 0 };
}
function removeDehydratedViews(lContainer) {
  let views = lContainer[DEHYDRATED_VIEWS] ?? [], renderer = lContainer[PARENT][RENDERER], retainedViews = [];
  for (let view of views) view.data[DEFER_BLOCK_ID] !== void 0 ? retainedViews.push(view) : removeDehydratedView(view, renderer);
  lContainer[DEHYDRATED_VIEWS] = retainedViews;
}
function removeDehydratedView(dehydratedView, renderer) {
  let nodesRemoved = 0, currentRNode = dehydratedView.firstChild;
  if (currentRNode) {
    let numNodes = dehydratedView.data[NUM_ROOT_NODES];
    for (; nodesRemoved < numNodes; ) {
      let nextSibling = currentRNode.nextSibling;
      nativeRemoveNode(renderer, currentRNode, false), currentRNode = nextSibling, nodesRemoved++;
    }
  }
}
var _findMatchingDehydratedViewImpl = () => null, _findAndReconcileMatchingDehydratedViewsImpl = () => null;
function findMatchingDehydratedView(lContainer, template) {
  return _findMatchingDehydratedViewImpl(lContainer, template);
}
function findAndReconcileMatchingDehydratedViews(lContainer, templateTNode, hostLView) {
  return _findAndReconcileMatchingDehydratedViewsImpl(lContainer, templateTNode, hostLView);
}
var ComponentRef$1 = class {
}, RendererFactory2 = class {
}, Renderer2 = class {
  destroyNode = null;
  static __NG_ELEMENT_ID__ = () => injectRenderer2();
};
function injectRenderer2() {
  let lView = getLView(), tNode = getCurrentTNode(), nodeAtIndex = getComponentLViewByIndex(tNode.index, lView);
  return (isLView(nodeAtIndex) ? nodeAtIndex : lView)[RENDERER];
}
var Sanitizer = (() => {
  class Sanitizer2 {
    static \u0275prov = \u0275\u0275defineInjectable({ token: Sanitizer2, providedIn: "root", factory: () => null });
  }
  return Sanitizer2;
})();
function getComponentName(def) {
  return def.debugInfo?.className || def.type.name || null;
}
var NOT_FOUND_CHECK_ONLY_ELEMENT_INJECTOR = {}, ChainedInjector = class {
  injector;
  parentInjector;
  constructor(injector, parentInjector) {
    this.injector = injector, this.parentInjector = parentInjector;
  }
  get(token, notFoundValue, options) {
    let value = this.injector.get(token, NOT_FOUND_CHECK_ONLY_ELEMENT_INJECTOR, options);
    return value !== NOT_FOUND_CHECK_ONLY_ELEMENT_INJECTOR || notFoundValue === NOT_FOUND_CHECK_ONLY_ELEMENT_INJECTOR ? value : this.parentInjector.get(token, notFoundValue, options);
  }
};
function updateBinding(lView, bindingIndex, value) {
  return lView[bindingIndex] = value;
}
function bindingUpdated(lView, bindingIndex, value) {
  if (value === NO_CHANGE) return false;
  let oldValue = lView[bindingIndex];
  return Object.is(oldValue, value) ? false : (lView[bindingIndex] = value, true);
}
function bindingUpdated2(lView, bindingIndex, exp1, exp2) {
  let different = bindingUpdated(lView, bindingIndex, exp1);
  return bindingUpdated(lView, bindingIndex + 1, exp2) || different;
}
function wrapListener(tNode, lView, listenerFn) {
  return function wrapListenerIn_markDirtyAndPreventDefault(event) {
    let nativeEl = wrapListenerIn_markDirtyAndPreventDefault.__ngNativeEl__;
    nativeEl !== void 0 && markEventHandledForElement(event, nativeEl);
    let startView = isComponentHost(tNode) ? getComponentLViewByIndex(tNode.index, lView) : lView;
    markViewDirty(startView, 5);
    let context3 = lView[CONTEXT], result = executeListenerWithErrorHandling(lView, context3, listenerFn, event), nextListenerFn = wrapListenerIn_markDirtyAndPreventDefault.__ngNextListenerFn__;
    for (; nextListenerFn; ) result = executeListenerWithErrorHandling(lView, context3, nextListenerFn, event) && result, nextListenerFn = nextListenerFn.__ngNextListenerFn__;
    return result;
  };
}
function executeListenerWithErrorHandling(lView, context3, listenerFn, e) {
  let prevConsumer = setActiveConsumer(null);
  try {
    return profiler(ProfilerEvent.OutputStart, context3, listenerFn), listenerFn(e) !== false;
  } catch (error) {
    return handleUncaughtError(lView, error), false;
  } finally {
    profiler(ProfilerEvent.OutputEnd, context3, listenerFn), setActiveConsumer(prevConsumer);
  }
}
function listenToDomEvent(tNode, tView, lView, eventTargetResolver, renderer, eventName, originalListener, wrappedListener) {
  let isTNodeDirectiveHost = isDirectiveHost(tNode), hasCoalesced = false, existingListener = null;
  if (!eventTargetResolver && isTNodeDirectiveHost && (existingListener = findExistingListener(tView, lView, eventName, tNode.index)), existingListener !== null) {
    let lastListenerFn = existingListener.__ngLastListenerFn__ || existingListener;
    lastListenerFn.__ngNextListenerFn__ = originalListener, existingListener.__ngLastListenerFn__ = originalListener, hasCoalesced = true;
  } else {
    let native = getNativeByTNode(tNode, lView), target = eventTargetResolver ? eventTargetResolver(native) : native;
    stashEventListenerImpl(lView, target, eventName, wrappedListener), eventTargetResolver || (wrappedListener.__ngNativeEl__ = native);
    let cleanupFn = renderer.listen(target, eventName, wrappedListener);
    if (!isAnimationEventType(eventName)) {
      let idxOrTargetGetter = eventTargetResolver ? (_lView) => eventTargetResolver(unwrapRNode(_lView[tNode.index])) : tNode.index;
      storeListenerCleanup(idxOrTargetGetter, tView, lView, eventName, wrappedListener, cleanupFn, false);
    }
  }
  return hasCoalesced;
}
function isAnimationEventType(eventName) {
  return eventName.startsWith("animation") || eventName.startsWith("transition");
}
function findExistingListener(tView, lView, eventName, tNodeIndex) {
  let tCleanup = tView.cleanup;
  if (tCleanup != null) for (let i = 0; i < tCleanup.length - 1; i += 2) {
    let cleanupEventName = tCleanup[i];
    if (cleanupEventName === eventName && tCleanup[i + 1] === tNodeIndex) {
      let lCleanup = lView[CLEANUP], listenerIdxInLCleanup = tCleanup[i + 2];
      return lCleanup && lCleanup.length > listenerIdxInLCleanup ? lCleanup[listenerIdxInLCleanup] : null;
    }
    typeof cleanupEventName == "string" && (i += 2);
  }
  return null;
}
function storeListenerCleanup(indexOrTargetGetter, tView, lView, eventName, listenerFn, cleanup, isOutput) {
  let tCleanup = tView.firstCreatePass ? getOrCreateTViewCleanup(tView) : null, lCleanup = getOrCreateLViewCleanup(lView), index = lCleanup.length;
  lCleanup.push(listenerFn, cleanup), tCleanup && tCleanup.push(eventName, indexOrTargetGetter, index, (index + 1) * (isOutput ? -1 : 1));
}
function listenToOutput(tNode, lView, directiveIndex, lookupName, eventName, listenerFn) {
  let instance = lView[directiveIndex], tView = lView[TVIEW], propertyName = tView.data[directiveIndex].outputs[lookupName], subscription = instance[propertyName].subscribe(listenerFn);
  storeListenerCleanup(tNode.index, tView, lView, eventName, listenerFn, subscription, true);
}
var BINDING = /* @__PURE__ */ Symbol("BINDING");
var SHARED_STYLES_HOST = new InjectionToken("");
function computeStaticStyling(tNode, attrs, writeToHost) {
  let styles = writeToHost ? tNode.styles : null, classes = writeToHost ? tNode.classes : null, mode = 0;
  if (attrs !== null) for (let i = 0; i < attrs.length; i++) {
    let value = attrs[i];
    if (typeof value == "number") mode = value;
    else if (mode == 1) classes = concatStringsWithSpace(classes, value);
    else if (mode == 2) {
      let style = value, styleValue = attrs[++i];
      styles = concatStringsWithSpace(styles, style + ": " + styleValue + ";");
    }
  }
  writeToHost ? tNode.styles = styles : tNode.stylesWithoutHost = styles, writeToHost ? tNode.classes = classes : tNode.classesWithoutHost = classes;
}
function \u0275\u0275directiveInject(token, flags = 0) {
  let lView = getLView();
  if (lView === null) return \u0275\u0275inject(token, flags);
  let tNode = getCurrentTNode();
  return getOrCreateInjectable(tNode, lView, resolveForwardRef(token), flags);
}
function \u0275\u0275invalidFactory() {
  let msg = "invalid";
  throw new Error(msg);
}
function resolveDirectives(tView, lView, tNode, localRefs, directiveMatcher) {
  let exportsMap = localRefs === null ? null : { "": -1 }, matchedDirectiveDefs = directiveMatcher(tView, tNode);
  if (matchedDirectiveDefs !== null) {
    let directiveDefs = matchedDirectiveDefs, hostDirectiveDefs = null, hostDirectiveRanges = null;
    for (let def of matchedDirectiveDefs) if (def.resolveHostDirectives !== null) {
      [directiveDefs, hostDirectiveDefs, hostDirectiveRanges] = def.resolveHostDirectives(matchedDirectiveDefs);
      break;
    }
    initializeDirectives(tView, lView, tNode, directiveDefs, exportsMap, hostDirectiveDefs, hostDirectiveRanges);
  }
  exportsMap !== null && localRefs !== null && cacheMatchingLocalNames(tNode, localRefs, exportsMap);
}
function cacheMatchingLocalNames(tNode, localRefs, exportsMap) {
  let localNames = tNode.localNames = [];
  for (let i = 0; i < localRefs.length; i += 2) {
    let index = exportsMap[localRefs[i + 1]];
    if (index == null) throw new RuntimeError(-301, false);
    localNames.push(localRefs[i], index);
  }
}
function markAsComponentHost(tView, hostTNode, componentOffset) {
  hostTNode.componentOffset = componentOffset, (tView.components ??= []).push(hostTNode.index);
}
function initializeDirectives(tView, lView, tNode, directives, exportsMap, hostDirectiveDefs, hostDirectiveRanges) {
  let directivesLength = directives.length, componentDef = null;
  for (let i = 0; i < directivesLength; i++) {
    let def = directives[i];
    componentDef === null && isComponentDef(def) && (componentDef = def, markAsComponentHost(tView, tNode, i)), diPublicInInjector(getOrCreateNodeInjectorForNode(tNode, lView), tView, def.type);
  }
  initTNodeFlags(tNode, tView.data.length, directivesLength), componentDef?.viewProvidersResolver && componentDef.viewProvidersResolver(componentDef);
  for (let i = 0; i < directivesLength; i++) {
    let def = directives[i];
    def.providersResolver && def.providersResolver(def);
  }
  let preOrderHooksFound = false, preOrderCheckHooksFound = false, directiveIdx = allocExpando(tView, lView, directivesLength, null);
  directivesLength > 0 && (tNode.directiveToIndex = /* @__PURE__ */ new Map());
  for (let i = 0; i < directivesLength; i++) {
    let def = directives[i];
    if (tNode.mergedAttrs = mergeHostAttrs(tNode.mergedAttrs, def.hostAttrs), configureViewWithDirective(tView, tNode, lView, directiveIdx, def), saveNameToExportMap(directiveIdx, def, exportsMap), hostDirectiveRanges !== null && hostDirectiveRanges.has(def)) {
      let [start, end] = hostDirectiveRanges.get(def);
      tNode.directiveToIndex.set(def.type, [directiveIdx, start + tNode.directiveStart, end + tNode.directiveStart]);
    } else (hostDirectiveDefs === null || !hostDirectiveDefs.has(def)) && tNode.directiveToIndex.set(def.type, directiveIdx);
    def.contentQueries !== null && (tNode.flags |= 4), (def.hostBindings !== null || def.hostAttrs !== null || def.hostVars !== 0) && (tNode.flags |= 64);
    let lifeCycleHooks = def.type.prototype;
    !preOrderHooksFound && (lifeCycleHooks.ngOnChanges || lifeCycleHooks.ngOnInit || lifeCycleHooks.ngDoCheck) && ((tView.preOrderHooks ??= []).push(tNode.index), preOrderHooksFound = true), !preOrderCheckHooksFound && (lifeCycleHooks.ngOnChanges || lifeCycleHooks.ngDoCheck) && ((tView.preOrderCheckHooks ??= []).push(tNode.index), preOrderCheckHooksFound = true), directiveIdx++;
  }
  initializeInputAndOutputAliases(tView, tNode, hostDirectiveDefs);
}
function initializeInputAndOutputAliases(tView, tNode, hostDirectiveDefs) {
  for (let index = tNode.directiveStart; index < tNode.directiveEnd; index++) {
    let directiveDef = tView.data[index];
    if (hostDirectiveDefs === null || !hostDirectiveDefs.has(directiveDef)) setupSelectorMatchedInputsOrOutputs(0, tNode, directiveDef, index), setupSelectorMatchedInputsOrOutputs(1, tNode, directiveDef, index), setupInitialInputs(tNode, index, false);
    else {
      let hostDirectiveDef = hostDirectiveDefs.get(directiveDef);
      setupHostDirectiveInputsOrOutputs(0, tNode, hostDirectiveDef, index), setupHostDirectiveInputsOrOutputs(1, tNode, hostDirectiveDef, index), setupInitialInputs(tNode, index, true);
    }
  }
}
function setupSelectorMatchedInputsOrOutputs(mode, tNode, def, directiveIndex) {
  let aliasMap = mode === 0 ? def.inputs : def.outputs;
  for (let publicName in aliasMap) if (Object.hasOwn(aliasMap, publicName)) {
    let bindings;
    mode === 0 ? bindings = tNode.inputs ??= {} : bindings = tNode.outputs ??= {}, bindings[publicName] ??= [], bindings[publicName].push(directiveIndex), setShadowStylingInputFlags(tNode, publicName);
  }
}
function setupHostDirectiveInputsOrOutputs(mode, tNode, config2, directiveIndex) {
  let aliasMap = mode === 0 ? config2.inputs : config2.outputs;
  for (let initialName in aliasMap) if (Object.hasOwn(aliasMap, initialName)) {
    let publicName = aliasMap[initialName], bindings;
    mode === 0 ? bindings = tNode.hostDirectiveInputs ??= {} : bindings = tNode.hostDirectiveOutputs ??= {}, bindings[publicName] ??= [], bindings[publicName].push(directiveIndex, initialName), setShadowStylingInputFlags(tNode, publicName);
  }
}
function setShadowStylingInputFlags(tNode, publicName) {
  publicName === "class" ? tNode.flags |= 8 : publicName === "style" && (tNode.flags |= 16);
}
function setupInitialInputs(tNode, directiveIndex, isHostDirective) {
  let { attrs, inputs, hostDirectiveInputs } = tNode;
  if (attrs === null || !isHostDirective && inputs === null || isHostDirective && hostDirectiveInputs === null || isInlineTemplate(tNode)) {
    tNode.initialInputs ??= [], tNode.initialInputs.push(null);
    return;
  }
  let inputsToStore = null, i = 0;
  for (; i < attrs.length; ) {
    let attrName = attrs[i];
    if (attrName === 0) {
      i += 4;
      continue;
    } else if (attrName === 5) {
      i += 2;
      continue;
    } else if (typeof attrName == "number") break;
    if (!isHostDirective && Object.hasOwn(inputs, attrName)) {
      let inputConfig = inputs[attrName];
      for (let index of inputConfig) if (index === directiveIndex) {
        inputsToStore ??= [], inputsToStore.push(attrName, attrs[i + 1]);
        break;
      }
    } else if (isHostDirective && Object.hasOwn(hostDirectiveInputs, attrName)) {
      let config2 = hostDirectiveInputs[attrName];
      for (let j = 0; j < config2.length; j += 2) if (config2[j] === directiveIndex) {
        inputsToStore ??= [], inputsToStore.push(config2[j + 1], attrs[i + 1]);
        break;
      }
    }
    i += 2;
  }
  tNode.initialInputs ??= [], tNode.initialInputs.push(inputsToStore);
}
function configureViewWithDirective(tView, tNode, lView, directiveIndex, def) {
  tView.data[directiveIndex] = def;
  let directiveFactory = def.factory || (def.factory = getFactoryDef(def.type, true)), nodeInjectorFactory = new NodeInjectorFactory(directiveFactory, isComponentDef(def), \u0275\u0275directiveInject, null);
  tView.blueprint[directiveIndex] = nodeInjectorFactory, lView[directiveIndex] = nodeInjectorFactory, registerHostBindingOpCodes(tView, tNode, directiveIndex, allocExpando(tView, lView, def.hostVars, NO_CHANGE), def);
}
function registerHostBindingOpCodes(tView, tNode, directiveIdx, directiveVarsIdx, def) {
  let hostBindings = def.hostBindings;
  if (hostBindings) {
    let hostBindingOpCodes = tView.hostBindingOpCodes;
    hostBindingOpCodes === null && (hostBindingOpCodes = tView.hostBindingOpCodes = []);
    let elementIndx = ~tNode.index;
    lastSelectedElementIdx(hostBindingOpCodes) != elementIndx && hostBindingOpCodes.push(elementIndx), hostBindingOpCodes.push(directiveIdx, directiveVarsIdx, hostBindings);
  }
}
function lastSelectedElementIdx(hostBindingOpCodes) {
  let i = hostBindingOpCodes.length;
  for (; i > 0; ) {
    let value = hostBindingOpCodes[--i];
    if (typeof value == "number" && value < 0) return value;
  }
  return 0;
}
function saveNameToExportMap(directiveIdx, def, exportsMap) {
  if (exportsMap) {
    if (def.exportAs) for (let i = 0; i < def.exportAs.length; i++) exportsMap[def.exportAs[i]] = directiveIdx;
    isComponentDef(def) && (exportsMap[""] = directiveIdx);
  }
}
function initTNodeFlags(tNode, index, numberOfDirectives) {
  tNode.flags |= 1, tNode.directiveStart = index, tNode.directiveEnd = index + numberOfDirectives, tNode.providerIndexes = index;
}
function directiveHostFirstCreatePass(index, lView, type, name, directiveMatcher, bindingsEnabled, attrsIndex, localRefsIndex) {
  let tView = lView[TVIEW], tViewConsts = tView.consts, attrs = getConstant(tViewConsts, attrsIndex), tNode = getOrCreateTNode(tView, index, type, name, attrs);
  return bindingsEnabled && resolveDirectives(tView, lView, tNode, getConstant(tViewConsts, localRefsIndex), directiveMatcher), tNode.mergedAttrs = mergeHostAttrs(tNode.mergedAttrs, tNode.attrs), tNode.attrs !== null && computeStaticStyling(tNode, tNode.attrs, false), tNode.mergedAttrs !== null && computeStaticStyling(tNode, tNode.mergedAttrs, true), tView.queries !== null && tView.queries.elementStart(tView, tNode), tNode;
}
function directiveHostEndFirstCreatePass(tView, tNode) {
  registerPostOrderHooks(tView, tNode), isContentQueryHost(tNode) && tView.queries.elementEnd(tNode);
}
function domOnlyFirstCreatePass(index, tView, type, name, attrsIndex, localRefsIndex) {
  let tViewConsts = tView.consts, attrs = getConstant(tViewConsts, attrsIndex), tNode = getOrCreateTNode(tView, index, type, name, attrs);
  if (tNode.mergedAttrs = mergeHostAttrs(tNode.mergedAttrs, tNode.attrs), localRefsIndex != null) {
    let refs = getConstant(tViewConsts, localRefsIndex);
    tNode.localNames = [];
    for (let i = 0; i < refs.length; i += 2) tNode.localNames.push(refs[i], -1);
  }
  return tNode.attrs !== null && computeStaticStyling(tNode, tNode.attrs, false), tNode.mergedAttrs !== null && computeStaticStyling(tNode, tNode.mergedAttrs, true), tView.queries !== null && tView.queries.elementStart(tView, tNode), tNode;
}
var shadowRootSupported = typeof ShadowRoot < "u", documentSupported = typeof Document < "u";
function toInputRefArray(map2) {
  return Object.keys(map2).map((name) => {
    let [propName, flags, transform] = map2[name], inputData = { propName, templateName: name, isSignal: (flags & InputFlags.SignalBased) !== 0 };
    return transform && (inputData.transform = transform), inputData;
  });
}
function toOutputRefArray(map2) {
  return Object.keys(map2).map((name) => ({ propName: map2[name], templateName: name }));
}
function createRootViewInjector(componentDef, environmentInjector, injector) {
  let realEnvironmentInjector = environmentInjector instanceof EnvironmentInjector ? environmentInjector : environmentInjector?.injector;
  return realEnvironmentInjector && componentDef.getStandaloneInjector !== null && (realEnvironmentInjector = componentDef.getStandaloneInjector(realEnvironmentInjector) || realEnvironmentInjector), realEnvironmentInjector ? new ChainedInjector(injector, realEnvironmentInjector) : injector;
}
function createRootLViewEnvironment(rootLViewInjector) {
  let rendererFactory = rootLViewInjector.get(RendererFactory2, null);
  if (rendererFactory === null) throw new RuntimeError(407, false);
  let sanitizer = rootLViewInjector.get(Sanitizer, null), changeDetectionScheduler = rootLViewInjector.get(ChangeDetectionScheduler, null), tracingService = rootLViewInjector.get(TracingService, null, { optional: true });
  return { rendererFactory, sanitizer, changeDetectionScheduler, ngReflect: false, tracingService };
}
function createHostElement(componentDef, renderer, hostElementNamespace) {
  let tagName = inferTagNameFromDefinition(componentDef);
  return createElementNode(renderer, tagName, tagName === "svg" ? SVG_NAMESPACE : tagName === "math" ? MATH_ML_NAMESPACE : hostElementNamespace);
}
function assertNotScriptHostElement(element) {
  if ((element && "localName" in element && typeof element.localName == "string" ? element.localName : element?.tagName)?.toLowerCase() === "script") throw new RuntimeError(905, false);
}
function inferTagNameFromDefinition(componentDef) {
  return (componentDef.selectors[0][0] || "div").toLowerCase();
}
var ComponentFactory = class {
  componentDef;
  ngModule;
  selector;
  componentType;
  ngContentSelectors;
  isBoundToModule;
  cachedInputs = null;
  cachedOutputs = null;
  get inputs() {
    return this.cachedInputs ??= toInputRefArray(this.componentDef.inputs), this.cachedInputs;
  }
  get outputs() {
    return this.cachedOutputs ??= toOutputRefArray(this.componentDef.outputs), this.cachedOutputs;
  }
  constructor(componentDef, ngModule) {
    this.componentDef = componentDef, this.ngModule = ngModule, this.componentType = componentDef.type, this.selector = stringifyCSSSelectorList(componentDef.selectors), this.ngContentSelectors = componentDef.ngContentSelectors ?? [], this.isBoundToModule = !!ngModule;
  }
  create(injector, projectableNodes, rootSelectorOrNode, environmentInjector, directives, componentBindings, hostElementNamespace, allowNonStandaloneDirectives) {
    profiler(ProfilerEvent.DynamicComponentStart);
    let prevConsumer = setActiveConsumer(null);
    try {
      let cmpDef = this.componentDef, rootViewInjector = createRootViewInjector(cmpDef, environmentInjector || this.ngModule, injector), environment = createRootLViewEnvironment(rootViewInjector), tracingService = environment.tracingService;
      return tracingService && tracingService.componentCreate ? tracingService.componentCreate(getComponentName(cmpDef), () => this.createComponentRef(environment, rootViewInjector, projectableNodes, rootSelectorOrNode, directives, componentBindings, hostElementNamespace, allowNonStandaloneDirectives)) : this.createComponentRef(environment, rootViewInjector, projectableNodes, rootSelectorOrNode, directives, componentBindings, hostElementNamespace, allowNonStandaloneDirectives);
    } finally {
      setActiveConsumer(prevConsumer);
    }
  }
  createComponentRef(environment, rootViewInjector, projectableNodes, rootSelectorOrNode, directives, componentBindings, hostElementNamespace, allowNonStandaloneDirectives) {
    let cmpDef = this.componentDef, rootTView = createRootTView(rootSelectorOrNode, cmpDef, componentBindings, directives, allowNonStandaloneDirectives), hostRenderer = environment.rendererFactory.createRenderer(null, cmpDef), hostElement = rootSelectorOrNode ? locateHostElement(hostRenderer, rootSelectorOrNode, cmpDef.encapsulation, rootViewInjector) : createHostElement(cmpDef, hostRenderer, hostElementNamespace ?? null);
    assertNotScriptHostElement(hostElement);
    let sharedStylesHost = rootViewInjector.get(SHARED_STYLES_HOST, null), styleHost = getStyleHost(hostElement, () => rootViewInjector.get(DOCUMENT, null) ?? getDocument());
    sharedStylesHost && sharedStylesHost.addHost(styleHost);
    let hasInputBindings = componentBindings?.some(isInputBinding) || directives?.some((d) => typeof d != "function" && d.bindings.some(isInputBinding)), rootLView = createLView(null, rootTView, null, 512 | getInitialLViewFlagsFromDef(cmpDef), null, null, environment, hostRenderer, rootViewInjector, null, retrieveHydrationInfo(hostElement, rootViewInjector, true));
    sharedStylesHost && shadowRootSupported && styleHost instanceof ShadowRoot && storeLViewOnDestroy(rootLView, () => {
      sharedStylesHost.removeHost(styleHost);
    }), rootLView[HEADER_OFFSET] = hostElement, enterView(rootLView);
    let componentView = null;
    try {
      let hostTNode = directiveHostFirstCreatePass(HEADER_OFFSET, rootLView, 2, "#host", () => rootTView.directiveRegistry, true, 0);
      setupStaticAttributes(hostRenderer, hostElement, hostTNode), attachPatchData(hostElement, rootLView), createDirectivesInstances(rootTView, rootLView, hostTNode), executeContentQueries(rootTView, hostTNode, rootLView), directiveHostEndFirstCreatePass(rootTView, hostTNode), projectableNodes !== void 0 && projectNodes(hostTNode, this.ngContentSelectors, projectableNodes), componentView = getComponentLViewByIndex(hostTNode.index, rootLView), rootLView[CONTEXT] = componentView[CONTEXT], renderView(rootTView, rootLView, null);
    } catch (e) {
      throw componentView !== null && unregisterLView(componentView), unregisterLView(rootLView), e;
    } finally {
      profiler(ProfilerEvent.DynamicComponentEnd), leaveView();
    }
    return new ComponentRef2(this.componentType, rootLView, !!hasInputBindings);
  }
};
function createRootTView(rootSelectorOrNode, componentDef, componentBindings, directives, allowNonStandaloneDirectives) {
  let tAttributes = rootSelectorOrNode ? ["ng-version", "22.2.0"] : extractAttrsAndClassesFromSelector(componentDef.selectors[0]), creationBindings = null, updateBindings = null, varsToAllocate = 0;
  if (componentBindings) for (let binding of componentBindings) varsToAllocate += binding[BINDING].requiredVars, binding.create && (binding.targetIdx = 0, (creationBindings ??= []).push(binding)), binding.update && (binding.targetIdx = 0, (updateBindings ??= []).push(binding));
  if (directives) for (let i = 0; i < directives.length; i++) {
    let directive = directives[i];
    if (typeof directive != "function") for (let binding of directive.bindings) {
      varsToAllocate += binding[BINDING].requiredVars;
      let targetDirectiveIdx = i + 1;
      binding.create && (binding.targetIdx = targetDirectiveIdx, (creationBindings ??= []).push(binding)), binding.update && (binding.targetIdx = targetDirectiveIdx, (updateBindings ??= []).push(binding));
    }
  }
  let directivesToApply = [componentDef];
  if (directives) for (let directive of directives) {
    let directiveType = typeof directive == "function" ? directive : directive.type, directiveDef = getDirectiveDef(directiveType);
    directivesToApply.push(directiveDef);
  }
  return createTView(0, null, getRootTViewTemplate(creationBindings, updateBindings), 1, varsToAllocate, directivesToApply, null, null, null, [tAttributes], null);
}
function getStyleHost(node, doc) {
  let rootNode = node.getRootNode?.();
  return documentSupported && rootNode instanceof Document ? rootNode.head : rootNode && shadowRootSupported && rootNode instanceof ShadowRoot ? rootNode : doc().head;
}
function getRootTViewTemplate(creationBindings, updateBindings) {
  return !creationBindings && !updateBindings ? null : (flags) => {
    if (flags & 1 && creationBindings) for (let binding of creationBindings) binding.create();
    if (flags & 2 && updateBindings) for (let binding of updateBindings) binding.update();
  };
}
function isInputBinding(binding) {
  let kind = binding[BINDING].kind;
  return kind === "input" || kind === "twoWay";
}
var ComponentRef2 = class extends ComponentRef$1 {
  _rootLView;
  _hasInputBindings;
  instance;
  hostView;
  changeDetectorRef;
  componentType;
  location;
  previousInputValues = null;
  _tNode;
  constructor(componentType, _rootLView, _hasInputBindings) {
    super(), this._rootLView = _rootLView, this._hasInputBindings = _hasInputBindings, this._tNode = getTNode(_rootLView[TVIEW], HEADER_OFFSET), this.location = createElementRef(this._tNode, _rootLView), this.instance = getComponentLViewByIndex(this._tNode.index, _rootLView)[CONTEXT], this.hostView = this.changeDetectorRef = new ViewRef(_rootLView, void 0), this.componentType = componentType;
  }
  setInput(name, value) {
    this._hasInputBindings;
    let tNode = this._tNode;
    if (this.previousInputValues ??= /* @__PURE__ */ new Map(), this.previousInputValues.has(name) && Object.is(this.previousInputValues.get(name), value)) return;
    let lView = this._rootLView, hasSetInput = setAllInputsForProperty(tNode, lView[TVIEW], lView, name, value);
    this.previousInputValues.set(name, value);
    let childComponentLView = getComponentLViewByIndex(tNode.index, lView);
    markViewDirty(childComponentLView, 1);
  }
  get injector() {
    return new NodeInjector(this._tNode, this._rootLView);
  }
  destroy() {
    this.hostView.destroy();
  }
  onDestroy(callback) {
    this.hostView.onDestroy(callback);
  }
};
function projectNodes(tNode, ngContentSelectors, projectableNodes) {
  let projection = tNode.projection = [];
  for (let i = 0; i < ngContentSelectors.length; i++) {
    let nodesforSlot = projectableNodes[i];
    projection.push(nodesforSlot != null && nodesforSlot.length ? Array.from(nodesforSlot) : null);
  }
}
var ViewContainerRef = /* @__PURE__ */ (() => {
  class ViewContainerRef2 {
    static __NG_ELEMENT_ID__ = injectViewContainerRef;
  }
  return ViewContainerRef2;
})();
function injectViewContainerRef() {
  let previousTNode = getCurrentTNode();
  return createContainerRef(previousTNode, getLView());
}
var R3ViewContainerRef = class _R3ViewContainerRef extends ViewContainerRef {
  _lContainer;
  _hostTNode;
  _hostLView;
  constructor(_lContainer, _hostTNode, _hostLView) {
    super(), this._lContainer = _lContainer, this._hostTNode = _hostTNode, this._hostLView = _hostLView;
  }
  get element() {
    return createElementRef(this._hostTNode, this._hostLView);
  }
  get injector() {
    return new NodeInjector(this._hostTNode, this._hostLView);
  }
  get parentInjector() {
    let parentLocation = getParentInjectorLocation(this._hostTNode, this._hostLView);
    if (hasParentInjector(parentLocation)) {
      let parentView = getParentInjectorView(parentLocation, this._hostLView), injectorIndex = getParentInjectorIndex(parentLocation), parentTNode = parentView[TVIEW].data[injectorIndex + 8];
      return new NodeInjector(parentTNode, parentView);
    } else return new NodeInjector(null, this._hostLView);
  }
  clear() {
    for (; this.length > 0; ) this.remove(this.length - 1);
  }
  get(index) {
    let viewRefs = getViewRefs(this._lContainer);
    return viewRefs !== null && viewRefs[index] || null;
  }
  get length() {
    return this._lContainer.length - CONTAINER_HEADER_OFFSET;
  }
  createEmbeddedView(templateRef, context3, indexOrOptions) {
    let index, injector, onError;
    typeof indexOrOptions == "number" ? index = indexOrOptions : indexOrOptions != null && (index = indexOrOptions.index, injector = indexOrOptions.injector, onError = indexOrOptions.onError);
    let dehydratedView = findMatchingDehydratedView(this._lContainer, templateRef.ssrId), viewRef = templateRef.createEmbeddedViewImpl(context3 || {}, injector, dehydratedView);
    return onError && (viewRef._lView[ON_ERROR] = onError), this.insertImpl(viewRef, index, shouldAddViewToDom(this._hostTNode, dehydratedView)), viewRef;
  }
  createComponent(componentType, opts, injector, projectableNodes, environmentInjector, directives, bindings) {
    let index, onError, options = opts || {};
    index = options.index, injector = options.injector, projectableNodes = options.projectableNodes, environmentInjector = options.environmentInjector || options.ngModuleRef, directives = options.directives, bindings = options.bindings, onError = options.onError;
    let componentFactory = new ComponentFactory(getComponentDef(componentType)), contextInjector = injector || this.parentInjector;
    if (!environmentInjector && componentFactory.ngModule == null) {
      let result = this.parentInjector.get(EnvironmentInjector, null);
      result && (environmentInjector = result);
    }
    let componentDef = getComponentDef(componentFactory.componentType ?? {}), dehydratedView = findMatchingDehydratedView(this._lContainer, componentDef?.id ?? null), rNode = dehydratedView?.firstChild ?? null, componentRef = componentFactory.create(contextInjector, projectableNodes, rNode, environmentInjector, directives, bindings, this._getHostElementNamespace());
    return onError && (componentRef.hostView._lView[ON_ERROR] = onError), this.insertImpl(componentRef.hostView, index, shouldAddViewToDom(this._hostTNode, dehydratedView)), componentRef;
  }
  _getHostElementNamespace() {
    if (this._hostTNode.type & 2) {
      let parentTNode = this._hostTNode.parent ?? this._hostLView[T_HOST];
      return parentTNode !== null && parentTNode.type & 2 && typeof parentTNode.value == "string" && parentTNode.value.toLowerCase() === "foreignobject" ? null : parentTNode?.namespace ?? null;
    }
    return this._hostTNode.namespace;
  }
  insert(viewRef, index) {
    return this.insertImpl(viewRef, index, true);
  }
  insertImpl(viewRef, index, addToDOM) {
    let lView = viewRef._lView;
    if (viewAttachedToContainer(lView)) {
      let prevIdx = this.indexOf(viewRef);
      if (prevIdx !== -1) this.detach(prevIdx);
      else {
        let prevLContainer = lView[PARENT], prevVCRef = new _R3ViewContainerRef(prevLContainer, prevLContainer[T_HOST], prevLContainer[PARENT]);
        prevVCRef.detach(prevVCRef.indexOf(viewRef));
      }
    }
    let adjustedIdx = this._adjustIndex(index), lContainer = this._lContainer;
    return addLViewToLContainer(lContainer, lView, adjustedIdx, addToDOM), viewRef.attachToViewContainerRef(), addToArray(getOrCreateViewRefs(lContainer), adjustedIdx, viewRef), viewRef;
  }
  move(viewRef, newIndex) {
    return this.insert(viewRef, newIndex);
  }
  indexOf(viewRef) {
    let viewRefsArr = getViewRefs(this._lContainer);
    return viewRefsArr !== null ? viewRefsArr.indexOf(viewRef) : -1;
  }
  remove(index) {
    let adjustedIdx = this._adjustIndex(index, -1), detachedView = detachView(this._lContainer, adjustedIdx);
    detachedView && (removeFromArray(getOrCreateViewRefs(this._lContainer), adjustedIdx), destroyLView(detachedView[TVIEW], detachedView));
  }
  detach(index) {
    let adjustedIdx = this._adjustIndex(index, -1), view = detachView(this._lContainer, adjustedIdx);
    return view && removeFromArray(getOrCreateViewRefs(this._lContainer), adjustedIdx) != null ? new ViewRef(view) : null;
  }
  _adjustIndex(index, shift = 0) {
    return index ?? this.length + shift;
  }
};
function getViewRefs(lContainer) {
  return lContainer[VIEW_REFS];
}
function getOrCreateViewRefs(lContainer) {
  return lContainer[VIEW_REFS] || (lContainer[VIEW_REFS] = []);
}
function createContainerRef(hostTNode, hostLView) {
  let lContainer, slotValue = hostLView[hostTNode.index];
  return isLContainer(slotValue) ? lContainer = slotValue : (lContainer = createLContainer(slotValue, hostLView, null, hostTNode), hostLView[hostTNode.index] = lContainer, addToEndOfViewTree(hostLView, lContainer)), _locateOrCreateAnchorNode(lContainer, hostLView, hostTNode, slotValue), new R3ViewContainerRef(lContainer, hostTNode, hostLView);
}
function insertAnchorNode(hostLView, hostTNode) {
  let renderer = hostLView[RENDERER], commentNode = renderer.createComment(""), hostNative = getNativeByTNode(hostTNode, hostLView), parentOfHostNative = renderer.parentNode(hostNative);
  return nativeInsertBefore(renderer, parentOfHostNative, commentNode, renderer.nextSibling(hostNative), false), commentNode;
}
var _locateOrCreateAnchorNode = createAnchorNode, _populateDehydratedViewsInLContainer = () => false;
function populateDehydratedViewsInLContainer(lContainer, tNode, hostLView) {
  return _populateDehydratedViewsInLContainer(lContainer, tNode, hostLView);
}
function createAnchorNode(lContainer, hostLView, hostTNode, slotValue) {
  if (lContainer[NATIVE]) return;
  let commentNode;
  hostTNode.type & 8 ? commentNode = unwrapRNode(slotValue) : commentNode = insertAnchorNode(hostLView, hostTNode), lContainer[NATIVE] = commentNode;
}
var LQuery_ = class _LQuery_ {
  queryList;
  matches = null;
  constructor(queryList) {
    this.queryList = queryList;
  }
  clone() {
    return new _LQuery_(this.queryList);
  }
  setDirty() {
    this.queryList.setDirty();
  }
}, LQueries_ = class _LQueries_ {
  queries;
  constructor(queries = []) {
    this.queries = queries;
  }
  createEmbeddedView(tView) {
    let tQueries = tView.queries;
    if (tQueries !== null) {
      let noOfInheritedQueries = tView.contentQueries !== null ? tView.contentQueries[0] : tQueries.length, viewLQueries = [];
      for (let i = 0; i < noOfInheritedQueries; i++) {
        let tQuery = tQueries.getByIndex(i), parentLQuery = this.queries[tQuery.indexInDeclarationView];
        viewLQueries.push(parentLQuery.clone());
      }
      return new _LQueries_(viewLQueries);
    }
    return null;
  }
  insertView(tView) {
    this.dirtyQueriesWithMatches(tView);
  }
  detachView(tView) {
    this.dirtyQueriesWithMatches(tView);
  }
  finishViewCreation(tView) {
    this.dirtyQueriesWithMatches(tView);
  }
  dirtyQueriesWithMatches(tView) {
    for (let i = 0; i < this.queries.length; i++) getTQuery(tView, i).matches !== null && this.queries[i].setDirty();
  }
}, TQueryMetadata_ = class {
  flags;
  read;
  predicate;
  constructor(predicate, flags, read = null) {
    this.flags = flags, this.read = read, typeof predicate == "string" ? this.predicate = splitQueryMultiSelectors(predicate) : this.predicate = predicate;
  }
}, TQueries_ = class _TQueries_ {
  queries;
  constructor(queries = []) {
    this.queries = queries;
  }
  elementStart(tView, tNode) {
    for (let i = 0; i < this.queries.length; i++) this.queries[i].elementStart(tView, tNode);
  }
  elementEnd(tNode) {
    for (let i = 0; i < this.queries.length; i++) this.queries[i].elementEnd(tNode);
  }
  embeddedTView(tNode) {
    let queriesForTemplateRef = null;
    for (let i = 0; i < this.length; i++) {
      let childQueryIndex = queriesForTemplateRef !== null ? queriesForTemplateRef.length : 0, tqueryClone = this.getByIndex(i).embeddedTView(tNode, childQueryIndex);
      tqueryClone && (tqueryClone.indexInDeclarationView = i, queriesForTemplateRef !== null ? queriesForTemplateRef.push(tqueryClone) : queriesForTemplateRef = [tqueryClone]);
    }
    return queriesForTemplateRef !== null ? new _TQueries_(queriesForTemplateRef) : null;
  }
  template(tView, tNode) {
    for (let i = 0; i < this.queries.length; i++) this.queries[i].template(tView, tNode);
  }
  getByIndex(index) {
    return this.queries[index];
  }
  get length() {
    return this.queries.length;
  }
  track(tquery) {
    this.queries.push(tquery);
  }
}, TQuery_ = class _TQuery_ {
  metadata;
  matches = null;
  indexInDeclarationView = -1;
  crossesNgTemplate = false;
  _declarationNodeIndex;
  _appliesToNextNode = true;
  constructor(metadata, nodeIndex = -1) {
    this.metadata = metadata, this._declarationNodeIndex = nodeIndex;
  }
  elementStart(tView, tNode) {
    this.isApplyingToNode(tNode) && this.matchTNode(tView, tNode);
  }
  elementEnd(tNode) {
    this._declarationNodeIndex === tNode.index && (this._appliesToNextNode = false);
  }
  template(tView, tNode) {
    this.elementStart(tView, tNode);
  }
  embeddedTView(tNode, childQueryIndex) {
    return this.isApplyingToNode(tNode) ? (this.crossesNgTemplate = true, this.addMatch(-tNode.index, childQueryIndex), new _TQuery_(this.metadata)) : null;
  }
  isApplyingToNode(tNode) {
    if (this._appliesToNextNode && (this.metadata.flags & 1) !== 1) {
      let declarationNodeIdx = this._declarationNodeIndex, parent = tNode.parent;
      for (; parent !== null && parent.type & 8 && parent.index !== declarationNodeIdx; ) parent = parent.parent;
      return declarationNodeIdx === (parent !== null ? parent.index : -1);
    }
    return this._appliesToNextNode;
  }
  matchTNode(tView, tNode) {
    let predicate = this.metadata.predicate;
    if (Array.isArray(predicate)) for (let i = 0; i < predicate.length; i++) {
      let name = predicate[i];
      this.matchTNodeWithReadOption(tView, tNode, getIdxOfMatchingSelector(tNode, name)), this.matchTNodeWithReadOption(tView, tNode, locateDirectiveOrProvider(tNode, tView, name, false, false));
    }
    else predicate === TemplateRef ? tNode.type & 4 && this.matchTNodeWithReadOption(tView, tNode, -1) : this.matchTNodeWithReadOption(tView, tNode, locateDirectiveOrProvider(tNode, tView, predicate, false, false));
  }
  matchTNodeWithReadOption(tView, tNode, nodeMatchIdx) {
    if (nodeMatchIdx !== null) {
      let read = this.metadata.read;
      if (read !== null) if (read === ElementRef || read === ViewContainerRef || read === Injector || read === TemplateRef && tNode.type & 4) this.addMatch(tNode.index, -2);
      else {
        let directiveOrProviderIdx = locateDirectiveOrProvider(tNode, tView, read, false, false);
        directiveOrProviderIdx !== null && this.addMatch(tNode.index, directiveOrProviderIdx);
      }
      else this.addMatch(tNode.index, nodeMatchIdx);
    }
  }
  addMatch(tNodeIdx, matchIdx) {
    this.matches === null ? this.matches = [tNodeIdx, matchIdx] : this.matches.push(tNodeIdx, matchIdx);
  }
};
function getIdxOfMatchingSelector(tNode, selector) {
  let localNames = tNode.localNames;
  if (localNames !== null) {
    for (let i = 0; i < localNames.length; i += 2) if (localNames[i] === selector) return localNames[i + 1];
  }
  return null;
}
function createResultByTNodeType(tNode, currentView) {
  return tNode.type & 11 ? createElementRef(tNode, currentView) : tNode.type & 4 ? createTemplateRef(tNode, currentView) : null;
}
function createResultForNode(lView, tNode, matchingIdx, read) {
  return matchingIdx === -1 ? createResultByTNodeType(tNode, lView) : matchingIdx === -2 ? createSpecialToken(lView, tNode, read) : getNodeInjectable(lView, lView[TVIEW], matchingIdx, tNode);
}
function createSpecialToken(lView, tNode, read) {
  if (read === ElementRef) return createElementRef(tNode, lView);
  if (read === TemplateRef) return createTemplateRef(tNode, lView);
  if (read === ViewContainerRef) return createContainerRef(tNode, lView);
  if (read === Injector) return new NodeInjector(tNode, lView);
}
function materializeViewResults(tView, lView, tQuery, queryIndex) {
  let lQuery = lView[QUERIES].queries[queryIndex];
  if (lQuery.matches === null) {
    let tViewData = tView.data, tQueryMatches = tQuery.matches, result = [];
    for (let i = 0; tQueryMatches !== null && i < tQueryMatches.length; i += 2) {
      let matchedNodeIdx = tQueryMatches[i];
      if (matchedNodeIdx < 0) result.push(null);
      else {
        let tNode = tViewData[matchedNodeIdx];
        result.push(createResultForNode(lView, tNode, tQueryMatches[i + 1], tQuery.metadata.read));
      }
    }
    lQuery.matches = result;
  }
  return lQuery.matches;
}
function collectQueryResults(tView, lView, queryIndex, result) {
  let tQuery = tView.queries.getByIndex(queryIndex), tQueryMatches = tQuery.matches;
  if (tQueryMatches !== null) {
    let lViewResults = materializeViewResults(tView, lView, tQuery, queryIndex);
    for (let i = 0; i < tQueryMatches.length; i += 2) {
      let tNodeIdx = tQueryMatches[i];
      if (tNodeIdx > 0) result.push(lViewResults[i / 2]);
      else {
        let childQueryIndex = tQueryMatches[i + 1], declarationLContainer = lView[-tNodeIdx];
        for (let i2 = CONTAINER_HEADER_OFFSET; i2 < declarationLContainer.length; i2++) {
          let embeddedLView = declarationLContainer[i2];
          embeddedLView[DECLARATION_LCONTAINER] === embeddedLView[PARENT] && collectQueryResults(embeddedLView[TVIEW], embeddedLView, childQueryIndex, result);
        }
        if (declarationLContainer[MOVED_VIEWS] !== null) {
          let embeddedLViews = declarationLContainer[MOVED_VIEWS];
          for (let i2 = 0; i2 < embeddedLViews.length; i2++) {
            let embeddedLView = embeddedLViews[i2];
            collectQueryResults(embeddedLView[TVIEW], embeddedLView, childQueryIndex, result);
          }
        }
      }
    }
  }
  return result;
}
function loadQueryInternal(lView, queryIndex) {
  return lView[QUERIES].queries[queryIndex].queryList;
}
function createLQuery(tView, lView, flags) {
  let queryList = new QueryList((flags & 4) === 4);
  return storeCleanupWithContext(tView, lView, queryList, queryList.destroy), (lView[QUERIES] ??= new LQueries_()).queries.push(new LQuery_(queryList)) - 1;
}
function createViewQuery(predicate, flags, read) {
  let tView = getTView();
  return tView.firstCreatePass && (createTQuery(tView, new TQueryMetadata_(predicate, flags, read), -1), (flags & 2) === 2 && (tView.staticViewQueries = true)), createLQuery(tView, getLView(), flags);
}
function splitQueryMultiSelectors(locator) {
  return locator.split(",").map((s) => s.trim());
}
function createTQuery(tView, metadata, nodeIndex) {
  tView.queries === null && (tView.queries = new TQueries_()), tView.queries.track(new TQuery_(metadata, nodeIndex));
}
function getTQuery(tView, index) {
  return tView.queries.getByIndex(index);
}
function getQueryResults(lView, queryIndex) {
  let tView = lView[TVIEW], tQuery = getTQuery(tView, queryIndex);
  return tQuery.crossesNgTemplate ? collectQueryResults(tView, lView, queryIndex, []) : materializeViewResults(tView, lView, tQuery, queryIndex);
}
function createQuerySignalFn(firstOnly, required, opts) {
  let node, signalFn = createComputed(() => {
    node._dirtyCounter();
    let value = refreshSignalQuery(node, firstOnly);
    if (required && value === void 0) throw new RuntimeError(-951, false);
    return value;
  });
  return node = signalFn[SIGNAL], node._dirtyCounter = signal(0), node._flatValue = void 0, signalFn;
}
function createSingleResultOptionalQuerySignalFn(opts) {
  return createQuerySignalFn(true, false, opts);
}
function createSingleResultRequiredQuerySignalFn(opts) {
  return createQuerySignalFn(true, true, opts);
}
function createMultiResultQuerySignalFn(opts) {
  return createQuerySignalFn(false, false, opts);
}
function bindQueryToSignal(target, queryIndex) {
  let node = target[SIGNAL];
  node._lView = getLView(), node._queryIndex = queryIndex, node._queryList = loadQueryInternal(node._lView, queryIndex), node._queryList.onDirty(() => node._dirtyCounter.update((v) => v + 1));
}
function refreshSignalQuery(node, firstOnly) {
  let lView = node._lView, queryIndex = node._queryIndex;
  if (lView === void 0 || queryIndex === void 0 || lView[FLAGS] & 4) return firstOnly ? void 0 : EMPTY_ARRAY;
  let queryList = loadQueryInternal(lView, queryIndex), results = getQueryResults(lView, queryIndex);
  return queryList.reset(results, unwrapElementRef), firstOnly ? queryList.first : queryList._changesDetected || node._flatValue === void 0 ? node._flatValue = queryList.toArray() : node._flatValue;
}
function isPromise2(obj) {
  return !!obj && typeof obj.then == "function";
}
function isSubscribable(obj) {
  return !!obj && typeof obj.subscribe == "function";
}
var NgModuleRef$1 = class {
}, NgModuleFactory$1 = class {
};
var NgModuleRef2 = class extends NgModuleRef$1 {
  ngModuleType;
  _parent;
  _bootstrapComponents = [];
  _r3Injector;
  instance;
  destroyCbs = [];
  constructor(ngModuleType, _parent, additionalProviders, runInjectorInitializers = true) {
    super(), this.ngModuleType = ngModuleType, this._parent = _parent;
    let ngModuleDef = getNgModuleDef(ngModuleType);
    this._bootstrapComponents = maybeUnwrapFn(ngModuleDef.bootstrap), this._r3Injector = createInjectorWithoutInjectorInstances(ngModuleType, _parent, [{ provide: NgModuleRef$1, useValue: this }, ...additionalProviders], stringify(ngModuleType), /* @__PURE__ */ new Set(["environment"])), runInjectorInitializers && this.resolveInjectorInitializers();
  }
  resolveInjectorInitializers() {
    this._r3Injector.resolveInjectorInitializers(), this.instance = this._r3Injector.get(this.ngModuleType);
  }
  get injector() {
    return this._r3Injector;
  }
  destroy() {
    let injector = this._r3Injector;
    !injector.destroyed && injector.destroy(), this.destroyCbs.forEach((fn) => fn()), this.destroyCbs = null;
  }
  onDestroy(callback) {
    this.destroyCbs.push(callback);
  }
}, NgModuleFactory2 = class extends NgModuleFactory$1 {
  moduleType;
  constructor(moduleType) {
    super(), this.moduleType = moduleType;
  }
  create(parentInjector) {
    return new NgModuleRef2(this.moduleType, parentInjector, []);
  }
};
var EnvironmentNgModuleRefAdapter = class extends NgModuleRef$1 {
  injector;
  instance = null;
  constructor(config2) {
    super();
    let injector = new R3Injector([...config2.providers, { provide: NgModuleRef$1, useValue: this }], config2.parent || getNullInjector(), config2.debugName, /* @__PURE__ */ new Set(["environment"]));
    this.injector = injector, config2.runEnvironmentInitializers && injector.resolveInjectorInitializers();
  }
  destroy() {
    this.injector.destroy();
  }
  onDestroy(callback) {
    this.injector.onDestroy(callback);
  }
};
function createEnvironmentInjector(providers, parent, debugName = null) {
  return new EnvironmentNgModuleRefAdapter({ providers, parent, debugName, runEnvironmentInitializers: true }).injector;
}
var StandaloneService = (() => {
  class StandaloneService2 {
    _injector;
    cachedInjectors = /* @__PURE__ */ new Map();
    constructor(_injector) {
      this._injector = _injector;
    }
    getOrCreateStandaloneInjector(componentDef) {
      if (!componentDef.standalone) return null;
      if (!this.cachedInjectors.has(componentDef)) {
        let providers = internalImportProvidersFrom(false, componentDef.type), standaloneInjector = providers.length > 0 ? createEnvironmentInjector([providers], this._injector, "") : null;
        this.cachedInjectors.set(componentDef, standaloneInjector);
      }
      return this.cachedInjectors.get(componentDef);
    }
    ngOnDestroy() {
      try {
        for (let injector of this.cachedInjectors.values()) injector !== null && injector.destroy();
      } finally {
        this.cachedInjectors.clear();
      }
    }
    static \u0275prov = \u0275\u0275defineInjectable({ token: StandaloneService2, providedIn: "environment", factory: () => new StandaloneService2(\u0275\u0275inject(EnvironmentInjector)) });
  }
  return StandaloneService2;
})();
function \u0275\u0275defineComponent(componentDefinition) {
  return noSideEffects(() => {
    let baseDef = getNgDirectiveDef(componentDefinition), def = __spreadProps(__spreadValues({}, baseDef), { decls: componentDefinition.decls, vars: componentDefinition.vars, template: componentDefinition.template, consts: componentDefinition.consts || null, ngContentSelectors: componentDefinition.ngContentSelectors, onPush: componentDefinition.changeDetection !== ChangeDetectionStrategy.Eager, directiveDefs: null, pipeDefs: null, dependencies: baseDef.standalone && componentDefinition.dependencies || null, getStandaloneInjector: baseDef.standalone ? (parentInjector) => parentInjector.get(StandaloneService).getOrCreateStandaloneInjector(def) : null, getExternalStyles: null, signals: componentDefinition.signals ?? false, data: componentDefinition.data || {}, encapsulation: componentDefinition.encapsulation || ViewEncapsulation.Emulated, styles: componentDefinition.styles || EMPTY_ARRAY, _: null, schemas: componentDefinition.schemas || null, tView: null, id: "" });
    baseDef.standalone && performanceMarkFeature("NgStandalone"), initFeatures(def);
    let dependencies = componentDefinition.dependencies;
    return def.directiveDefs = extractDefListOrFactory(dependencies, extractDirectiveDef), def.pipeDefs = extractDefListOrFactory(dependencies, getPipeDef), def.id = getComponentId(def), def;
  });
}
function extractDirectiveDef(type) {
  return getComponentDef(type) || getDirectiveDef(type);
}
function parseAndConvertInputsForDefinition(obj, declaredInputs) {
  if (obj == null) return EMPTY_OBJ;
  let newLookup = {};
  for (let minifiedKey in obj) if (Object.hasOwn(obj, minifiedKey)) {
    let value = obj[minifiedKey], publicName, declaredName, inputFlags, transform;
    Array.isArray(value) ? (inputFlags = value[0], publicName = value[1], declaredName = value[2] ?? publicName, transform = value[3] || null) : (publicName = value, declaredName = value, inputFlags = InputFlags.None, transform = null), newLookup[publicName] = [minifiedKey, inputFlags, transform], declaredInputs[publicName] = declaredName;
  }
  return newLookup;
}
function parseAndConvertOutputsForDefinition(obj) {
  if (obj == null) return EMPTY_OBJ;
  let newLookup = {};
  for (let minifiedKey in obj) Object.hasOwn(obj, minifiedKey) && (newLookup[obj[minifiedKey]] = minifiedKey);
  return newLookup;
}
function \u0275\u0275defineDirective(directiveDefinition) {
  return noSideEffects(() => {
    let def = getNgDirectiveDef(directiveDefinition);
    return initFeatures(def), def;
  });
}
function \u0275\u0275definePipe(pipeDef) {
  return { type: pipeDef.type, name: pipeDef.name, factory: null, pure: pipeDef.pure !== false, standalone: pipeDef.standalone ?? true, onDestroy: pipeDef.type.prototype.ngOnDestroy || null };
}
function getNgDirectiveDef(directiveDefinition) {
  let declaredInputs = {};
  return { type: directiveDefinition.type, providersResolver: null, viewProvidersResolver: null, factory: null, hostBindings: directiveDefinition.hostBindings || null, hostVars: directiveDefinition.hostVars || 0, hostAttrs: directiveDefinition.hostAttrs || null, contentQueries: directiveDefinition.contentQueries || null, declaredInputs, inputConfig: directiveDefinition.inputs || EMPTY_OBJ, exportAs: directiveDefinition.exportAs || null, standalone: directiveDefinition.standalone ?? true, signals: directiveDefinition.signals === true, selectors: directiveDefinition.selectors || EMPTY_ARRAY, viewQuery: directiveDefinition.viewQuery || null, features: directiveDefinition.features || null, setInput: null, resolveHostDirectives: null, hostDirectives: null, controlDef: null, signalFormsInputPresence: null, inputs: parseAndConvertInputsForDefinition(directiveDefinition.inputs, declaredInputs), outputs: parseAndConvertOutputsForDefinition(directiveDefinition.outputs), debugInfo: null };
}
function initFeatures(definition) {
  definition.features?.forEach((fn) => fn(definition));
}
function extractDefListOrFactory(dependencies, defExtractor) {
  return dependencies ? () => {
    let resolvedDependencies = typeof dependencies == "function" ? dependencies() : dependencies, result = [];
    for (let dep of resolvedDependencies) {
      let definition = defExtractor(dep);
      definition !== null && result.push(definition);
    }
    return result;
  } : null;
}
function getComponentId(componentDef) {
  let hash = 0, componentDefConsts = typeof componentDef.consts == "function" ? "" : componentDef.consts, hashSelectors = [componentDef.selectors, componentDef.ngContentSelectors, componentDef.hostVars, componentDef.hostAttrs, componentDefConsts, componentDef.vars, componentDef.decls, componentDef.encapsulation, componentDef.standalone, componentDef.signals, componentDef.exportAs, JSON.stringify(componentDef.inputs), JSON.stringify(componentDef.outputs), Object.getOwnPropertyNames(componentDef.type.prototype), !!componentDef.contentQueries, !!componentDef.viewQuery];
  for (let char of hashSelectors.join("|")) hash = Math.imul(31, hash) + char.charCodeAt(0) << 0;
  return hash += 2147483648, "c" + hash;
}
var APP_INITIALIZER = new InjectionToken("");
function provideAppInitializer(initializerFn) {
  return makeEnvironmentProviders([{ provide: APP_INITIALIZER, multi: true, useValue: initializerFn }]);
}
var ApplicationInitStatus = (() => {
  class ApplicationInitStatus2 {
    resolve;
    reject;
    initialized = false;
    done = false;
    donePromise = new Promise((res, rej) => {
      this.resolve = res, this.reject = rej;
    });
    appInits = inject2(APP_INITIALIZER, { optional: true }) ?? [];
    injector = inject2(Injector);
    constructor() {
    }
    runInitializers() {
      if (this.initialized) return;
      let asyncInitPromises = [];
      for (let appInits of this.appInits) {
        let initResult = runInInjectionContext(this.injector, appInits);
        if (isPromise2(initResult)) asyncInitPromises.push(initResult);
        else if (isSubscribable(initResult)) {
          let observableAsPromise = new Promise((resolve, reject) => {
            initResult.subscribe({ complete: resolve, error: reject });
          });
          asyncInitPromises.push(observableAsPromise);
        }
      }
      let complete = () => {
        this.done = true, this.resolve();
      };
      Promise.all(asyncInitPromises).then(() => {
        complete();
      }).catch((e) => {
        this.reject(e);
      }), asyncInitPromises.length === 0 && complete(), this.initialized = true;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ApplicationInitStatus2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: ApplicationInitStatus2, factory: ApplicationInitStatus2.\u0275fac });
  }
  return ApplicationInitStatus2;
})();
function getSuperType(type) {
  return Object.getPrototypeOf(type.prototype).constructor;
}
function \u0275\u0275InheritDefinitionFeature(definition) {
  let superType = getSuperType(definition.type), shouldInheritFields = true, inheritanceChain = [definition];
  for (; superType && superType !== Function.prototype && superType !== Object.prototype; ) {
    let superDef, cmpDef = Object.hasOwn(superType, NG_COMP_DEF) ? superType[NG_COMP_DEF] : void 0, dirDef = Object.hasOwn(superType, NG_DIR_DEF) ? superType[NG_DIR_DEF] : void 0;
    if (isComponentDef(definition)) superDef = cmpDef ?? dirDef;
    else {
      if (cmpDef) throw new RuntimeError(903, false);
      superDef = dirDef;
    }
    if (superDef) {
      if (shouldInheritFields) {
        inheritanceChain.push(superDef);
        let writeableDef = definition;
        writeableDef.inputs = maybeUnwrapEmpty(definition.inputs), writeableDef.declaredInputs = maybeUnwrapEmpty(definition.declaredInputs), writeableDef.outputs = maybeUnwrapEmpty(definition.outputs);
        let superHostBindings = superDef.hostBindings;
        superHostBindings && inheritHostBindings(definition, superHostBindings);
        let superViewQuery = superDef.viewQuery, superContentQueries = superDef.contentQueries;
        if (superViewQuery && inheritViewQuery(definition, superViewQuery), superContentQueries && inheritContentQueries(definition, superContentQueries), mergeInputsWithTransforms(definition, superDef), fillProperties(definition.outputs, superDef.outputs), isComponentDef(superDef) && superDef.data.animation) {
          let defData = definition.data;
          defData.animation = (defData.animation || []).concat(superDef.data.animation);
        }
      }
      let features = superDef.features;
      if (features) for (let i = 0; i < features.length; i++) {
        let feature = features[i];
        feature && feature.ngInherit && feature(definition), feature === \u0275\u0275InheritDefinitionFeature && (shouldInheritFields = false);
      }
    }
    superType = Object.getPrototypeOf(superType);
  }
  mergeHostAttrsAcrossInheritance(inheritanceChain);
}
function mergeInputsWithTransforms(target, source) {
  for (let key in source.inputs) {
    if (!Object.hasOwn(source.inputs, key) || Object.hasOwn(target.inputs, key)) continue;
    let value = source.inputs[key];
    value !== void 0 && (target.inputs[key] = value, target.declaredInputs[key] = source.declaredInputs[key]);
  }
}
function mergeHostAttrsAcrossInheritance(inheritanceChain) {
  let hostVars = 0, hostAttrs = null;
  for (let i = inheritanceChain.length - 1; i >= 0; i--) {
    let def = inheritanceChain[i];
    def.hostVars = hostVars += def.hostVars, def.hostAttrs = mergeHostAttrs(def.hostAttrs, hostAttrs = mergeHostAttrs(hostAttrs, def.hostAttrs));
  }
}
function maybeUnwrapEmpty(value) {
  return value === EMPTY_OBJ ? {} : value === EMPTY_ARRAY ? [] : value;
}
function inheritViewQuery(definition, superViewQuery) {
  let prevViewQuery = definition.viewQuery;
  prevViewQuery ? definition.viewQuery = (rf, ctx) => {
    superViewQuery(rf, ctx), prevViewQuery(rf, ctx);
  } : definition.viewQuery = superViewQuery;
}
function inheritContentQueries(definition, superContentQueries) {
  let prevContentQueries = definition.contentQueries;
  prevContentQueries ? definition.contentQueries = (rf, ctx, directiveIndex) => {
    superContentQueries(rf, ctx, directiveIndex), prevContentQueries(rf, ctx, directiveIndex);
  } : definition.contentQueries = superContentQueries;
}
function inheritHostBindings(definition, superHostBindings) {
  let prevHostBindings = definition.hostBindings;
  prevHostBindings ? definition.hostBindings = (rf, ctx) => {
    superHostBindings(rf, ctx), prevHostBindings(rf, ctx);
  } : definition.hostBindings = superHostBindings;
}
function templateCreate(tNode, declarationLView, declarationTView, index, templateFn, decls, vars, flags) {
  if (declarationTView.firstCreatePass) {
    tNode.mergedAttrs = mergeHostAttrs(tNode.mergedAttrs, tNode.attrs);
    let embeddedTView = tNode.tView = createTView(2, tNode, templateFn, decls, vars, declarationTView.directiveRegistry, declarationTView.pipeRegistry, null, declarationTView.schemas, declarationTView.consts, null);
    declarationTView.queries !== null && (declarationTView.queries.template(declarationTView, tNode), embeddedTView.queries = declarationTView.queries.embeddedTView(tNode));
  }
  flags && (tNode.flags |= flags), setCurrentTNode(tNode, false);
  let comment = _locateOrCreateContainerAnchor(declarationTView, declarationLView, tNode, index);
  wasLastNodeCreated() && appendChild(declarationTView, declarationLView, comment, tNode), attachPatchData(comment, declarationLView);
  let lContainer = createLContainer(comment, declarationLView, comment, tNode);
  declarationLView[index + HEADER_OFFSET] = lContainer, addToEndOfViewTree(declarationLView, lContainer), populateDehydratedViewsInLContainer(lContainer, tNode, declarationLView);
}
function declareDirectiveHostTemplate(declarationLView, declarationTView, index, templateFn, decls, vars, tagName, attrs, flags, localRefsIndex, localRefExtractor) {
  let adjustedIndex = index + HEADER_OFFSET, tNode;
  return declarationTView.firstCreatePass ? (tNode = getOrCreateTNode(declarationTView, adjustedIndex, 4, tagName || null, attrs || null), getBindingsEnabled() && resolveDirectives(declarationTView, declarationLView, tNode, getConstant(declarationTView.consts, localRefsIndex), findDirectiveDefMatches), registerPostOrderHooks(declarationTView, tNode)) : tNode = declarationTView.data[adjustedIndex], templateCreate(tNode, declarationLView, declarationTView, index, templateFn, decls, vars, flags), isDirectiveHost(tNode) && createDirectivesInstances(declarationTView, declarationLView, tNode), localRefsIndex != null && saveResolvedLocalsInData(declarationLView, tNode, localRefExtractor), tNode;
}
function declareNoDirectiveHostTemplate(declarationLView, declarationTView, index, templateFn, decls, vars, tagName, attrs, flags, localRefsIndex, localRefExtractor) {
  let adjustedIndex = index + HEADER_OFFSET, tNode;
  if (declarationTView.firstCreatePass) {
    if (tNode = getOrCreateTNode(declarationTView, adjustedIndex, 4, tagName || null, attrs || null), localRefsIndex != null) {
      let refs = getConstant(declarationTView.consts, localRefsIndex);
      tNode.localNames = [];
      for (let i = 0; i < refs.length; i += 2) tNode.localNames.push(refs[i], -1);
    }
  } else tNode = declarationTView.data[adjustedIndex];
  return templateCreate(tNode, declarationLView, declarationTView, index, templateFn, decls, vars, flags), localRefsIndex != null && saveResolvedLocalsInData(declarationLView, tNode, localRefExtractor), tNode;
}
function \u0275\u0275template(index, templateFn, decls, vars, tagName, attrsIndex, localRefsIndex, localRefExtractor) {
  let lView = getLView(), tView = getTView(), attrs = getConstant(tView.consts, attrsIndex);
  return declareDirectiveHostTemplate(lView, tView, index, templateFn, decls, vars, tagName, attrs, void 0, localRefsIndex, localRefExtractor), \u0275\u0275template;
}
var _locateOrCreateContainerAnchor = createContainerAnchorImpl;
function createContainerAnchorImpl(tView, lView, tNode, index) {
  return lastNodeWasCreated(true), lView[RENDERER].createComment("");
}
var Console = (() => {
  class Console2 {
    log(message) {
      console.log(message);
    }
    warn(message) {
      console.warn(message);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Console2)();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: Console2, factory: Console2.\u0275fac, providedIn: "platform" });
  }
  return Console2;
})();
var TESTABILITY = new InjectionToken("");
var APP_BOOTSTRAP_LISTENER = new InjectionToken("");
function publishSignalConfiguration() {
  setThrowInvalidWriteToSignalError(() => {
    let errorMessage = "";
    throw new RuntimeError(-600, errorMessage);
  });
}
var MAXIMUM_REFRESH_RERUNS = 10;
var ApplicationRef = (() => {
  class ApplicationRef2 {
    _runningTick = false;
    _destroyed = false;
    _destroyListeners = [];
    _views = [];
    internalErrorHandler = inject2(INTERNAL_APPLICATION_ERROR_HANDLER);
    afterRenderManager = inject2(AfterRenderManager);
    zonelessEnabled = inject2(ZONELESS_ENABLED);
    rootEffectScheduler = inject2(EffectScheduler);
    dirtyFlags = 0;
    tracingSnapshot = null;
    allTestViews = /* @__PURE__ */ new Set();
    autoDetectTestViews = /* @__PURE__ */ new Set();
    includeAllTestViews = false;
    afterTick = new Subject();
    get allViews() {
      return [...(this.includeAllTestViews ? this.allTestViews : this.autoDetectTestViews).keys(), ...this._views];
    }
    get destroyed() {
      return this._destroyed;
    }
    componentTypes = [];
    components = [];
    internalPendingTask = inject2(PendingTasksInternal);
    get isStable() {
      return this.internalPendingTask.hasPendingTasksObservable.pipe(map((pending) => !pending));
    }
    constructor() {
      inject2(TracingService, { optional: true });
    }
    whenStable() {
      let subscription;
      return new Promise((resolve) => {
        subscription = this.isStable.subscribe({ next: (stable) => {
          stable && resolve();
        } });
      }).finally(() => {
        subscription.unsubscribe();
      });
    }
    _injector = inject2(EnvironmentInjector);
    _rendererFactory = null;
    get injector() {
      return this._injector;
    }
    bootstrap(component, rootSelectorOrNode) {
      return this.bootstrapImpl(component, rootSelectorOrNode);
    }
    bootstrapImpl(component, hostElementOrOptions, injector = Injector.NULL) {
      return this._injector.get(NgZone).run(() => {
        if (profiler(ProfilerEvent.BootstrapComponentStart), !this._injector.get(ApplicationInitStatus).done) {
          let errorMessage = "";
          throw new RuntimeError(405, errorMessage);
        }
        let componentDef = getComponentDef(component), ngModule = this._injector.get(NgModuleRef$1), componentFactory = new ComponentFactory(componentDef, ngModule);
        this.componentTypes.push(component);
        let { hostElement, directives, bindings } = normalizeBootstrapOptions(hostElementOrOptions), selectorOrNode = hostElement || componentFactory.selector, compRef = componentFactory.create(injector, [], selectorOrNode, ngModule.injector, directives, bindings), nativeElement = compRef.location.nativeElement, testability = compRef.injector.get(TESTABILITY, null);
        return testability?.registerApplication(nativeElement), compRef.onDestroy(() => {
          this.detachView(compRef.hostView), remove(this.components, compRef), testability?.unregisterApplication(nativeElement);
        }), this._loadComponent(compRef), profiler(ProfilerEvent.BootstrapComponentEnd, compRef), compRef;
      });
    }
    tick() {
      this.zonelessEnabled || (this.dirtyFlags |= 1), this._tick();
    }
    _tick() {
      profiler(ProfilerEvent.ChangeDetectionStart), this.tracingSnapshot !== null ? this.tracingSnapshot.run(TracingAction.CHANGE_DETECTION, this.tickImpl) : this.tickImpl();
    }
    tickImpl = () => {
      if (this._runningTick) throw profiler(ProfilerEvent.ChangeDetectionEnd), new RuntimeError(101, false);
      let prevConsumer = setActiveConsumer(null);
      try {
        this._runningTick = true, this.synchronize();
      } finally {
        this._runningTick = false, this.tracingSnapshot?.dispose(), this.tracingSnapshot = null, setActiveConsumer(prevConsumer), this.afterTick.next(), profiler(ProfilerEvent.ChangeDetectionEnd);
      }
    };
    synchronize() {
      this._rendererFactory === null && !this._injector.destroyed && (this._rendererFactory = this._injector.get(RendererFactory2, null, { optional: true }));
      let runs = 0;
      for (; this.dirtyFlags !== 0 && runs++ < MAXIMUM_REFRESH_RERUNS; ) {
        profiler(ProfilerEvent.ChangeDetectionSyncStart);
        try {
          this.synchronizeOnce();
        } finally {
          profiler(ProfilerEvent.ChangeDetectionSyncEnd);
        }
      }
    }
    synchronizeOnce() {
      this.dirtyFlags & 16 && (this.dirtyFlags &= -17, this.rootEffectScheduler.flush());
      let ranDetectChanges = false;
      if (this.dirtyFlags & 7) {
        let useGlobalCheck = !!(this.dirtyFlags & 1);
        this.dirtyFlags &= -8, this.dirtyFlags |= 8;
        for (let { _lView } of this.allViews) {
          if (!useGlobalCheck && !requiresRefreshOrTraversal(_lView)) continue;
          let mode = useGlobalCheck && !this.zonelessEnabled ? 0 : 1;
          detectChangesInternal(_lView, mode), ranDetectChanges = true;
        }
        if (this.dirtyFlags &= -5, this.syncDirtyFlagsWithViews(), this.dirtyFlags & 23) return;
      }
      ranDetectChanges || (this._rendererFactory?.begin?.(), this._rendererFactory?.end?.()), this.dirtyFlags & 8 && (this.dirtyFlags &= -9, this.afterRenderManager.execute()), this.syncDirtyFlagsWithViews();
    }
    syncDirtyFlagsWithViews() {
      if (this.allViews.some(({ _lView }) => requiresRefreshOrTraversal(_lView))) {
        this.dirtyFlags |= 2;
        return;
      } else this.dirtyFlags &= -8;
    }
    attachView(viewRef) {
      let view = viewRef;
      this._views.push(view), view.attachToAppRef(this);
    }
    detachView(viewRef) {
      let view = viewRef;
      remove(this._views, view), view.detachFromAppRef();
    }
    _loadComponent(componentRef) {
      this.attachView(componentRef.hostView);
      try {
        this.tick();
      } catch (e) {
        this.internalErrorHandler(e);
      }
      this.components.push(componentRef), this._injector.get(APP_BOOTSTRAP_LISTENER, []).forEach((listener) => listener(componentRef));
    }
    ngOnDestroy() {
      if (!this._destroyed) try {
        this._destroyListeners.forEach((listener) => listener()), this._views.slice().forEach((view) => view.destroy());
      } finally {
        this._destroyed = true, this._views = [], this._destroyListeners = [];
      }
    }
    onDestroy(callback) {
      return this._destroyListeners.push(callback), () => remove(this._destroyListeners, callback);
    }
    destroy() {
      if (this._destroyed) throw new RuntimeError(406, false);
      let injector = this._injector;
      injector.destroy && !injector.destroyed && injector.destroy();
    }
    get viewCount() {
      return this._views.length;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ApplicationRef2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: ApplicationRef2, factory: ApplicationRef2.\u0275fac });
  }
  return ApplicationRef2;
})();
function normalizeBootstrapOptions(hostElementOrOptions) {
  return hostElementOrOptions === void 0 || typeof hostElementOrOptions == "string" || hostElementOrOptions instanceof Element ? { hostElement: hostElementOrOptions } : hostElementOrOptions;
}
function remove(list, el) {
  let index = list.indexOf(el);
  index > -1 && list.splice(index, 1);
}
function \u0275\u0275ariaProperty(name, value) {
  let lView = getLView(), bindingIndex = nextBindingIndex();
  if (bindingUpdated(lView, bindingIndex, value)) {
    let tView = getTView(), tNode = getSelectedTNode();
    if (setAllInputsForProperty(tNode, tView, lView, name, value)) isComponentHost(tNode) && markDirtyIfOnPush(lView, tNode.index);
    else {
      let element = getNativeByTNode(tNode, lView);
      setElementAttribute(lView[RENDERER], element, null, tNode.value, name, value, null);
    }
  }
  return \u0275\u0275ariaProperty;
}
function \u0275\u0275attribute(name, value, sanitizer, namespace) {
  let lView = getLView(), bindingIndex = nextBindingIndex();
  if (bindingUpdated(lView, bindingIndex, value)) {
    let tView = getTView(), tNode = getSelectedTNode();
    elementAttributeInternal(tNode, lView, name, value, sanitizer, namespace);
  }
  return \u0275\u0275attribute;
}
var LiveCollection = class {
  destroy(item) {
  }
  updateValue(index, value) {
  }
  swap(index1, index2) {
    let startIdx = Math.min(index1, index2), endIdx = Math.max(index1, index2), endItem = this.detach(endIdx);
    if (endIdx - startIdx > 1) {
      let startItem = this.detach(startIdx);
      this.attach(startIdx, endItem), this.attach(endIdx, startItem);
    } else this.attach(startIdx, endItem);
  }
  move(prevIndex, newIdx) {
    this.attach(newIdx, this.detach(prevIndex));
  }
};
function valuesMatching(liveIdx, liveValue, newIdx, newValue, trackBy) {
  return liveIdx === newIdx && Object.is(liveValue, newValue) ? 1 : Object.is(trackBy(liveIdx, liveValue), trackBy(newIdx, newValue)) ? -1 : 0;
}
function reconcile(liveCollection, newCollection, trackByFn, reactiveConsumer) {
  let detachedItems, liveKeysInTheFuture, liveStartIdx = 0, liveEndIdx = liveCollection.length - 1, duplicateKeys = void 0;
  if (Array.isArray(newCollection)) {
    setActiveConsumer(reactiveConsumer);
    let newEndIdx = newCollection.length - 1;
    for (setActiveConsumer(null); liveStartIdx <= liveEndIdx && liveStartIdx <= newEndIdx; ) {
      let liveStartValue = liveCollection.at(liveStartIdx), newStartValue = newCollection[liveStartIdx], isStartMatching = valuesMatching(liveStartIdx, liveStartValue, liveStartIdx, newStartValue, trackByFn);
      if (isStartMatching !== 0) {
        isStartMatching < 0 && liveCollection.updateValue(liveStartIdx, newStartValue), liveStartIdx++;
        continue;
      }
      let liveEndValue = liveCollection.at(liveEndIdx), newEndValue = newCollection[newEndIdx], isEndMatching = valuesMatching(liveEndIdx, liveEndValue, newEndIdx, newEndValue, trackByFn);
      if (isEndMatching !== 0) {
        isEndMatching < 0 && liveCollection.updateValue(liveEndIdx, newEndValue), liveEndIdx--, newEndIdx--;
        continue;
      }
      let liveStartKey = trackByFn(liveStartIdx, liveStartValue), liveEndKey = trackByFn(liveEndIdx, liveEndValue), newStartKey = trackByFn(liveStartIdx, newStartValue);
      if (Object.is(newStartKey, liveEndKey)) {
        let newEndKey = trackByFn(newEndIdx, newEndValue);
        Object.is(newEndKey, liveStartKey) ? (liveCollection.swap(liveStartIdx, liveEndIdx), liveCollection.updateValue(liveEndIdx, newEndValue), newEndIdx--, liveEndIdx--) : liveCollection.move(liveEndIdx, liveStartIdx), liveCollection.updateValue(liveStartIdx, newStartValue), liveStartIdx++;
        continue;
      }
      if (detachedItems ??= new UniqueValueMultiKeyMap(), liveKeysInTheFuture ??= initLiveItemsInTheFuture(liveCollection, liveStartIdx, liveEndIdx, trackByFn), attachPreviouslyDetached(liveCollection, detachedItems, liveStartIdx, newStartKey)) liveCollection.updateValue(liveStartIdx, newStartValue), liveStartIdx++, liveEndIdx++;
      else if (liveKeysInTheFuture.has(newStartKey)) detachedItems.set(liveStartKey, liveCollection.detach(liveStartIdx)), liveEndIdx--;
      else {
        let newItem = liveCollection.create(liveStartIdx, newCollection[liveStartIdx]);
        liveCollection.attach(liveStartIdx, newItem), liveStartIdx++, liveEndIdx++;
      }
    }
    for (; liveStartIdx <= newEndIdx; ) createOrAttach(liveCollection, detachedItems, trackByFn, liveStartIdx, newCollection[liveStartIdx]), liveStartIdx++;
  } else if (newCollection != null) {
    setActiveConsumer(reactiveConsumer);
    let newCollectionIterator = newCollection[Symbol.iterator]();
    setActiveConsumer(null);
    let newIterationResult = newCollectionIterator.next();
    for (; !newIterationResult.done && liveStartIdx <= liveEndIdx; ) {
      let liveValue = liveCollection.at(liveStartIdx), newValue = newIterationResult.value, isStartMatching = valuesMatching(liveStartIdx, liveValue, liveStartIdx, newValue, trackByFn);
      if (isStartMatching !== 0) isStartMatching < 0 && liveCollection.updateValue(liveStartIdx, newValue), liveStartIdx++, newIterationResult = newCollectionIterator.next();
      else {
        detachedItems ??= new UniqueValueMultiKeyMap(), liveKeysInTheFuture ??= initLiveItemsInTheFuture(liveCollection, liveStartIdx, liveEndIdx, trackByFn);
        let newKey = trackByFn(liveStartIdx, newValue);
        if (attachPreviouslyDetached(liveCollection, detachedItems, liveStartIdx, newKey)) liveCollection.updateValue(liveStartIdx, newValue), liveStartIdx++, liveEndIdx++, newIterationResult = newCollectionIterator.next();
        else if (!liveKeysInTheFuture.has(newKey)) liveCollection.attach(liveStartIdx, liveCollection.create(liveStartIdx, newValue)), liveStartIdx++, liveEndIdx++, newIterationResult = newCollectionIterator.next();
        else {
          let liveKey = trackByFn(liveStartIdx, liveValue);
          detachedItems.set(liveKey, liveCollection.detach(liveStartIdx)), liveEndIdx--;
        }
      }
    }
    for (; !newIterationResult.done; ) createOrAttach(liveCollection, detachedItems, trackByFn, liveCollection.length, newIterationResult.value), newIterationResult = newCollectionIterator.next();
  }
  for (; liveStartIdx <= liveEndIdx; ) liveCollection.destroy(liveCollection.detach(liveEndIdx--));
  detachedItems?.forEach((item) => {
    liveCollection.destroy(item);
  });
}
function attachPreviouslyDetached(prevCollection, detachedItems, index, key) {
  return detachedItems !== void 0 && detachedItems.has(key) ? (prevCollection.attach(index, detachedItems.get(key)), detachedItems.delete(key), true) : false;
}
function createOrAttach(liveCollection, detachedItems, trackByFn, index, value) {
  if (attachPreviouslyDetached(liveCollection, detachedItems, index, trackByFn(index, value))) liveCollection.updateValue(index, value);
  else {
    let newItem = liveCollection.create(index, value);
    liveCollection.attach(index, newItem);
  }
}
function initLiveItemsInTheFuture(liveCollection, start, end, trackByFn) {
  let keys = /* @__PURE__ */ new Set();
  for (let i = start; i <= end; i++) keys.add(trackByFn(i, liveCollection.at(i)));
  return keys;
}
var UniqueValueMultiKeyMap = class {
  kvMap = /* @__PURE__ */ new Map();
  _vMap = void 0;
  has(key) {
    return this.kvMap.has(key);
  }
  delete(key) {
    if (!this.has(key)) return false;
    let value = this.kvMap.get(key);
    return this._vMap !== void 0 && this._vMap.has(value) ? (this.kvMap.set(key, this._vMap.get(value)), this._vMap.delete(value)) : this.kvMap.delete(key), true;
  }
  get(key) {
    return this.kvMap.get(key);
  }
  set(key, value) {
    if (this.kvMap.has(key)) {
      let prevValue = this.kvMap.get(key);
      this._vMap === void 0 && (this._vMap = /* @__PURE__ */ new Map());
      let vMap = this._vMap;
      for (; vMap.has(prevValue); ) prevValue = vMap.get(prevValue);
      vMap.set(prevValue, value);
    } else this.kvMap.set(key, value);
  }
  forEach(cb) {
    for (let [key, value] of this.kvMap) if (cb(value, key), this._vMap !== void 0) {
      let vMap = this._vMap;
      for (; vMap.has(value); ) value = vMap.get(value), cb(value, key);
    }
  }
};
function \u0275\u0275conditionalCreate(index, templateFn, decls, vars, tagName, attrsIndex, localRefsIndex, localRefExtractor) {
  performanceMarkFeature("NgControlFlow");
  let lView = getLView(), tView = getTView(), attrs = getConstant(tView.consts, attrsIndex);
  return declareNoDirectiveHostTemplate(lView, tView, index, templateFn, decls, vars, tagName, attrs, 256, localRefsIndex, localRefExtractor), \u0275\u0275conditionalBranchCreate;
}
function \u0275\u0275conditionalBranchCreate(index, templateFn, decls, vars, tagName, attrsIndex, localRefsIndex, localRefExtractor) {
  return performanceMarkFeature("NgControlFlow"), createControlFlowBranch(index, templateFn, decls, vars, tagName, attrsIndex, localRefsIndex, localRefExtractor), \u0275\u0275conditionalBranchCreate;
}
function createControlFlowBranch(index, templateFn, decls, vars, tagName, attrsIndex, localRefsIndex, localRefExtractor) {
  let lView = getLView(), tView = getTView(), attrs = getConstant(tView.consts, attrsIndex);
  declareNoDirectiveHostTemplate(lView, tView, index, templateFn, decls, vars, tagName, attrs, 512, localRefsIndex, localRefExtractor);
}
function \u0275\u0275conditional(matchingTemplateIndex, contextValue) {
  performanceMarkFeature("NgControlFlow");
  let hostLView = getLView(), bindingIndex = nextBindingIndex(), prevMatchingTemplateIndex = hostLView[bindingIndex] !== NO_CHANGE ? hostLView[bindingIndex] : -1, prevContainer = prevMatchingTemplateIndex !== -1 ? getLContainer(hostLView, HEADER_OFFSET + prevMatchingTemplateIndex) : void 0, viewInContainerIdx = 0;
  if (bindingUpdated(hostLView, bindingIndex, matchingTemplateIndex)) {
    let prevConsumer = setActiveConsumer(null);
    try {
      if (prevContainer !== void 0 && removeLViewFromLContainer(prevContainer, viewInContainerIdx), matchingTemplateIndex !== -1) {
        let nextLContainerIndex = HEADER_OFFSET + matchingTemplateIndex, nextContainer = getLContainer(hostLView, nextLContainerIndex), templateTNode = getExistingTNode(hostLView[TVIEW], nextLContainerIndex), dehydratedView = findAndReconcileMatchingDehydratedViews(nextContainer, templateTNode, hostLView), embeddedLView = createAndRenderEmbeddedLView(hostLView, templateTNode, contextValue, { dehydratedView });
        addLViewToLContainer(nextContainer, embeddedLView, viewInContainerIdx, shouldAddViewToDom(templateTNode, dehydratedView));
      }
    } finally {
      setActiveConsumer(prevConsumer);
    }
  } else if (prevContainer !== void 0) {
    let lView = getLViewFromLContainer(prevContainer, viewInContainerIdx);
    lView !== void 0 && (lView[CONTEXT] = contextValue);
  }
}
var RepeaterContext = class {
  lContainer;
  $implicit;
  $index;
  constructor(lContainer, $implicit, $index) {
    this.lContainer = lContainer, this.$implicit = $implicit, this.$index = $index;
  }
  get $count() {
    return this.lContainer.length - CONTAINER_HEADER_OFFSET;
  }
};
var RepeaterMetadata = class {
  hasEmptyBlock;
  trackByFn;
  liveCollection;
  constructor(hasEmptyBlock, trackByFn, liveCollection) {
    this.hasEmptyBlock = hasEmptyBlock, this.trackByFn = trackByFn, this.liveCollection = liveCollection;
  }
};
function \u0275\u0275repeaterCreate(index, templateFn, decls, vars, tagName, attrsIndex, trackByFn, trackByUsesComponentInstance, emptyTemplateFn, emptyDecls, emptyVars, emptyTagName, emptyAttrsIndex) {
  performanceMarkFeature("NgControlFlow");
  let lView = getLView(), tView = getTView(), hasEmptyBlock = emptyTemplateFn !== void 0, hostLView = getLView(), boundTrackBy = trackByUsesComponentInstance ? trackByFn.bind(hostLView[DECLARATION_COMPONENT_VIEW][CONTEXT]) : trackByFn, metadata = new RepeaterMetadata(hasEmptyBlock, boundTrackBy);
  hostLView[HEADER_OFFSET + index] = metadata, declareNoDirectiveHostTemplate(lView, tView, index + 1, templateFn, decls, vars, tagName, getConstant(tView.consts, attrsIndex), 256), hasEmptyBlock && declareNoDirectiveHostTemplate(lView, tView, index + 2, emptyTemplateFn, emptyDecls, emptyVars, emptyTagName, getConstant(tView.consts, emptyAttrsIndex), 512);
}
var LiveCollectionLContainerImpl = class extends LiveCollection {
  lContainer;
  hostLView;
  templateTNode;
  operationsCounter = void 0;
  needsIndexUpdate = false;
  constructor(lContainer, hostLView, templateTNode) {
    super(), this.lContainer = lContainer, this.hostLView = hostLView, this.templateTNode = templateTNode;
  }
  get length() {
    return this.lContainer.length - CONTAINER_HEADER_OFFSET;
  }
  at(index) {
    return this.getLView(index)[CONTEXT].$implicit;
  }
  attach(index, lView) {
    let dehydratedView = lView[HYDRATION];
    this.needsIndexUpdate ||= index !== this.length, addLViewToLContainer(this.lContainer, lView, index, shouldAddViewToDom(this.templateTNode, dehydratedView)), clearDetachAnimationList(this.lContainer, index);
  }
  detach(index) {
    return this.needsIndexUpdate ||= index !== this.length - 1, maybeInitDetachAnimationList(this.lContainer, index), detachExistingView(this.lContainer, index);
  }
  create(index, value) {
    let dehydratedView = findMatchingDehydratedView(this.lContainer, this.templateTNode.tView.ssrId);
    return createAndRenderEmbeddedLView(this.hostLView, this.templateTNode, new RepeaterContext(this.lContainer, value, index), { dehydratedView });
  }
  destroy(lView) {
    destroyLView(lView[TVIEW], lView);
  }
  updateValue(index, value) {
    this.getLView(index)[CONTEXT].$implicit = value;
  }
  reset() {
    this.needsIndexUpdate = false;
  }
  updateIndexes() {
    if (this.needsIndexUpdate) for (let i = 0; i < this.length; i++) this.getLView(i)[CONTEXT].$index = i;
  }
  getLView(index) {
    return getExistingLViewFromLContainer(this.lContainer, index);
  }
};
function \u0275\u0275repeater(collection) {
  let prevConsumer = setActiveConsumer(null), metadataSlotIdx = getSelectedIndex();
  try {
    let hostLView = getLView(), hostTView = hostLView[TVIEW], metadata = hostLView[metadataSlotIdx], containerIndex = metadataSlotIdx + 1, lContainer = getLContainer(hostLView, containerIndex);
    if (metadata.liveCollection === void 0) {
      let itemTemplateTNode = getExistingTNode(hostTView, containerIndex);
      metadata.liveCollection = new LiveCollectionLContainerImpl(lContainer, hostLView, itemTemplateTNode);
    } else metadata.liveCollection.reset();
    let liveCollection = metadata.liveCollection;
    if (reconcile(liveCollection, collection, metadata.trackByFn, prevConsumer), liveCollection.updateIndexes(), metadata.hasEmptyBlock) {
      let bindingIndex = nextBindingIndex(), isCollectionEmpty = liveCollection.length === 0;
      if (bindingUpdated(hostLView, bindingIndex, isCollectionEmpty)) {
        let emptyTemplateIndex = metadataSlotIdx + 2, lContainerForEmpty = getLContainer(hostLView, emptyTemplateIndex);
        if (isCollectionEmpty) {
          let emptyTemplateTNode = getExistingTNode(hostTView, emptyTemplateIndex), dehydratedView = findAndReconcileMatchingDehydratedViews(lContainerForEmpty, emptyTemplateTNode, hostLView), embeddedLView = createAndRenderEmbeddedLView(hostLView, emptyTemplateTNode, void 0, { dehydratedView });
          addLViewToLContainer(lContainerForEmpty, embeddedLView, 0, shouldAddViewToDom(emptyTemplateTNode, dehydratedView));
        } else hostTView.firstUpdatePass && removeDehydratedViews(lContainerForEmpty), removeLViewFromLContainer(lContainerForEmpty, 0);
      }
    }
  } finally {
    setActiveConsumer(prevConsumer);
  }
}
function getLContainer(lView, index) {
  return lView[index];
}
function clearDetachAnimationList(lContainer, index) {
  if (lContainer.length <= CONTAINER_HEADER_OFFSET) return;
  let indexInContainer = CONTAINER_HEADER_OFFSET + index, viewToDetach = lContainer[indexInContainer];
  viewToDetach && clearViewDetachAnimations(viewToDetach);
}
function maybeInitDetachAnimationList(lContainer, index) {
  if (lContainer.length <= CONTAINER_HEADER_OFFSET) return;
  let indexInContainer = CONTAINER_HEADER_OFFSET + index, viewToDetach = lContainer[indexInContainer];
  viewToDetach && initViewDetachAnimations(viewToDetach);
}
function detachExistingView(lContainer, index) {
  return detachView(lContainer, index);
}
function getExistingLViewFromLContainer(lContainer, index) {
  return getLViewFromLContainer(lContainer, index);
}
function getExistingTNode(tView, index) {
  return getTNode(tView, index);
}
function \u0275\u0275property(propName, value, sanitizer) {
  let lView = getLView(), bindingIndex = nextBindingIndex();
  if (bindingUpdated(lView, bindingIndex, value)) {
    let tView = getTView(), tNode = getSelectedTNode();
    setPropertyAndInputs(tNode, lView, propName, value, lView[RENDERER], sanitizer);
  }
  return \u0275\u0275property;
}
function setDirectiveInputsWhichShadowsStyling(tView, tNode, lView, value, isClassBased) {
  setAllInputsForProperty(tNode, tView, lView, isClassBased ? "class" : "style", value);
}
function \u0275\u0275elementStart(index, name, attrsIndex, localRefsIndex) {
  let lView = getLView(), tView = lView[TVIEW], adjustedIndex = index + HEADER_OFFSET, tNode = tView.firstCreatePass ? directiveHostFirstCreatePass(adjustedIndex, lView, 2, name, findDirectiveDefMatches, getBindingsEnabled(), attrsIndex, localRefsIndex) : tView.data[adjustedIndex];
  if (isComponentHost(tNode)) {
    let tracingService = lView[ENVIRONMENT].tracingService;
    if (tracingService && tracingService.componentCreate) {
      let def = tView.data[tNode.directiveStart + tNode.componentOffset];
      return tracingService.componentCreate(getComponentName(def), () => (initializeElement(index, name, lView, tNode, localRefsIndex), \u0275\u0275elementStart));
    }
  }
  return initializeElement(index, name, lView, tNode, localRefsIndex), \u0275\u0275elementStart;
}
function initializeElement(index, name, lView, tNode, localRefsIndex) {
  if (elementLikeStartShared(tNode, lView, index, name, _locateOrCreateElementNode), isDirectiveHost(tNode)) {
    let tView = lView[TVIEW];
    createDirectivesInstances(tView, lView, tNode), executeContentQueries(tView, tNode, lView);
  }
  localRefsIndex != null && saveResolvedLocalsInData(lView, tNode);
}
function \u0275\u0275elementEnd() {
  let tView = getTView(), initialTNode = getCurrentTNode(), currentTNode = elementLikeEndShared(initialTNode);
  return tView.firstCreatePass && directiveHostEndFirstCreatePass(tView, currentTNode), isSkipHydrationRootTNode(currentTNode) && leaveSkipHydrationBlock(), decreaseElementDepthCount(), currentTNode.classesWithoutHost != null && hasClassInput(currentTNode) && setDirectiveInputsWhichShadowsStyling(tView, currentTNode, getLView(), currentTNode.classesWithoutHost, true), currentTNode.stylesWithoutHost != null && hasStyleInput(currentTNode) && setDirectiveInputsWhichShadowsStyling(tView, currentTNode, getLView(), currentTNode.stylesWithoutHost, false), \u0275\u0275elementEnd;
}
function \u0275\u0275element(index, name, attrsIndex, localRefsIndex) {
  return \u0275\u0275elementStart(index, name, attrsIndex, localRefsIndex), \u0275\u0275elementEnd(), \u0275\u0275element;
}
function \u0275\u0275domElementStart(index, name, attrsIndex, localRefsIndex) {
  let lView = getLView(), tView = lView[TVIEW], adjustedIndex = index + HEADER_OFFSET, tNode = tView.firstCreatePass ? domOnlyFirstCreatePass(adjustedIndex, tView, 2, name, attrsIndex, localRefsIndex) : tView.data[adjustedIndex];
  return elementLikeStartShared(tNode, lView, index, name, _locateOrCreateElementNode), localRefsIndex != null && saveResolvedLocalsInData(lView, tNode), \u0275\u0275domElementStart;
}
function \u0275\u0275domElementEnd() {
  let initialTNode = getCurrentTNode(), currentTNode = elementLikeEndShared(initialTNode);
  return isSkipHydrationRootTNode(currentTNode) && leaveSkipHydrationBlock(), decreaseElementDepthCount(), \u0275\u0275domElementEnd;
}
function \u0275\u0275domElement(index, name, attrsIndex, localRefsIndex) {
  return \u0275\u0275domElementStart(index, name, attrsIndex, localRefsIndex), \u0275\u0275domElementEnd(), \u0275\u0275domElement;
}
var _locateOrCreateElementNode = (tView, lView, tNode, name, index) => (lastNodeWasCreated(true), createElementNode(lView[RENDERER], name, getNamespace()));
function \u0275\u0275getCurrentView() {
  return getLView();
}
function \u0275\u0275domProperty(propName, value, sanitizer) {
  let lView = getLView(), bindingIndex = nextBindingIndex();
  if (bindingUpdated(lView, bindingIndex, value)) {
    let tView = getTView(), tNode = getSelectedTNode();
    setDomProperty(tNode, lView, propName, value, lView[RENDERER], sanitizer);
  }
  return \u0275\u0275domProperty;
}
var u = void 0;
function plural(val) {
  let i = Math.floor(Math.abs(val)), v = val.toString().replace(/^[^.]*\.?/, "").length;
  return i === 1 && v === 0 ? 1 : 5;
}
var localeEn = ["en", [["a", "p"], ["AM", "PM"]], [["AM", "PM"]], [["S", "M", "T", "W", "T", "F", "S"], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]], u, [["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]], u, [["B", "A"], ["BC", "AD"], ["Before Christ", "Anno Domini"]], 0, [6, 0], ["M/d/yy", "MMM d, y", "MMMM d, y", "EEEE, MMMM d, y"], ["h:mm\u202Fa", "h:mm:ss\u202Fa", "h:mm:ss\u202Fa z", "h:mm:ss\u202Fa zzzz"], ["{1}, {0}", u, u, u], [".", ",", ";", "%", "+", "-", "E", "\xD7", "\u2030", "\u221E", "NaN", ":"], ["#,##0.###", "#,##0%", "\xA4#,##0.00", "#E0"], "USD", "$", "US Dollar", {}, "ltr", plural], LOCALE_DATA = /* @__PURE__ */ Object.create(null);
function findLocaleData(locale) {
  let normalizedLocale = normalizeLocale(locale), match2 = getLocaleData(normalizedLocale);
  if (match2) return match2;
  let parentLocale = normalizedLocale.split("-")[0];
  if (match2 = getLocaleData(parentLocale), match2) return match2;
  if (parentLocale === "en") return localeEn;
  throw new RuntimeError(701, false);
}
function getLocaleData(normalizedLocale) {
  if (!(normalizedLocale in LOCALE_DATA)) {
    let globalLocaleData = _global.ng && _global.ng.common && _global.ng.common.locales && _global.ng.common.locales[normalizedLocale];
    return globalLocaleData !== void 0 && (LOCALE_DATA[normalizedLocale] = globalLocaleData), globalLocaleData;
  }
  return LOCALE_DATA[normalizedLocale];
}
var LocaleDataIndex = { LocaleId: 0, DayPeriodsFormat: 1, DayPeriodsStandalone: 2, DaysFormat: 3, DaysStandalone: 4, MonthsFormat: 5, MonthsStandalone: 6, Eras: 7, FirstDayOfWeek: 8, WeekendRange: 9, DateFormat: 10, TimeFormat: 11, DateTimeFormat: 12, NumberSymbols: 13, NumberFormats: 14, CurrencyCode: 15, CurrencySymbol: 16, CurrencyName: 17, Currencies: 18, Directionality: 19, PluralCase: 20, ExtraData: 21 };
function normalizeLocale(locale) {
  return locale.toLowerCase().replace(/_/g, "-");
}
var DEFAULT_LOCALE_ID = "en-US";
var LOCALE_ID$1 = DEFAULT_LOCALE_ID;
function setLocaleId(localeId) {
  typeof localeId == "string" && (LOCALE_ID$1 = localeId.toLowerCase().replace(/_/g, "-"));
}
function \u0275\u0275listener(eventName, listenerFn, eventTargetResolver) {
  let lView = getLView(), tView = getTView(), tNode = getCurrentTNode();
  return listenerInternal(tView, lView, lView[RENDERER], tNode, eventName, listenerFn, eventTargetResolver), \u0275\u0275listener;
}
function \u0275\u0275domListener(eventName, listenerFn, eventTargetResolver) {
  let lView = getLView(), tView = getTView(), tNode = getCurrentTNode();
  return (tNode.type & 3 || eventTargetResolver) && listenToDomEvent(tNode, tView, lView, eventTargetResolver, lView[RENDERER], eventName, listenerFn, wrapListener(tNode, lView, listenerFn)), \u0275\u0275domListener;
}
function listenerInternal(tView, lView, renderer, tNode, eventName, listenerFn, eventTargetResolver) {
  let processOutputs = true, wrappedListener = null;
  if ((tNode.type & 3 || eventTargetResolver) && (wrappedListener ??= wrapListener(tNode, lView, listenerFn), listenToDomEvent(tNode, tView, lView, eventTargetResolver, renderer, eventName, listenerFn, wrappedListener) && (processOutputs = false)), processOutputs) {
    let outputConfig = tNode.outputs?.[eventName], hostDirectiveOutputConfig = tNode.hostDirectiveOutputs?.[eventName];
    if (hostDirectiveOutputConfig && hostDirectiveOutputConfig.length) for (let i = 0; i < hostDirectiveOutputConfig.length; i += 2) {
      let index = hostDirectiveOutputConfig[i], lookupName = hostDirectiveOutputConfig[i + 1];
      wrappedListener ??= wrapListener(tNode, lView, listenerFn), listenToOutput(tNode, lView, index, lookupName, eventName, wrappedListener);
    }
    if (outputConfig && outputConfig.length) for (let index of outputConfig) wrappedListener ??= wrapListener(tNode, lView, listenerFn), listenToOutput(tNode, lView, index, eventName, eventName, wrappedListener);
  }
}
function \u0275\u0275nextContext(level = 1) {
  return nextContextImpl(level);
}
function matchingProjectionSlotIndex(tNode, projectionSlots) {
  let wildcardNgContentIndex = null, ngProjectAsAttrVal = getProjectAsAttrValue(tNode);
  for (let i = 0; i < projectionSlots.length; i++) {
    let slotValue = projectionSlots[i];
    if (slotValue === "*") {
      wildcardNgContentIndex = i;
      continue;
    }
    if (ngProjectAsAttrVal === null ? isNodeMatchingSelectorList(tNode, slotValue, true) : isSelectorInSelectorList(ngProjectAsAttrVal, slotValue)) return i;
  }
  return wildcardNgContentIndex;
}
function \u0275\u0275projectionDef(projectionSlots) {
  let componentNode = getLView()[DECLARATION_COMPONENT_VIEW][T_HOST];
  if (!componentNode.projection) {
    let numProjectionSlots = projectionSlots ? projectionSlots.length : 1, projectionHeads = componentNode.projection = newArray(numProjectionSlots, null), tails = projectionHeads.slice(), componentChild = componentNode.child;
    for (; componentChild !== null; ) {
      if (componentChild.type !== 128) {
        let slotIndex = projectionSlots ? matchingProjectionSlotIndex(componentChild, projectionSlots) : 0;
        slotIndex !== null && (tails[slotIndex] ? tails[slotIndex].projectionNext = componentChild : projectionHeads[slotIndex] = componentChild, tails[slotIndex] = componentChild);
      }
      componentChild = componentChild.next;
    }
  }
}
function \u0275\u0275projection(nodeIndex, selectorIndex = 0, attrs, fallbackTemplateFn, fallbackDecls, fallbackVars) {
  let lView = getLView(), tView = getTView(), fallbackIndex = fallbackTemplateFn ? nodeIndex + 1 : null;
  fallbackIndex !== null && declareNoDirectiveHostTemplate(lView, tView, fallbackIndex, fallbackTemplateFn, fallbackDecls, fallbackVars, null, attrs);
  let tProjectionNode = getOrCreateTNode(tView, HEADER_OFFSET + nodeIndex, 16, null, attrs || null);
  tProjectionNode.projection === null && (tProjectionNode.projection = selectorIndex), setCurrentTNodeAsNotParent();
  let isNodeCreationMode = !lView[HYDRATION] || isInSkipHydrationBlock();
  lView[DECLARATION_COMPONENT_VIEW][T_HOST].projection[tProjectionNode.projection] === null && fallbackIndex !== null ? insertFallbackContent(lView, tView, fallbackIndex) : isNodeCreationMode && !isDetachedByI18n(tProjectionNode) && applyProjection(tView, lView, tProjectionNode);
}
function insertFallbackContent(lView, tView, fallbackIndex) {
  let adjustedIndex = HEADER_OFFSET + fallbackIndex, fallbackTNode = tView.data[adjustedIndex], fallbackLContainer = lView[adjustedIndex], dehydratedView = findMatchingDehydratedView(fallbackLContainer, fallbackTNode.tView.ssrId), fallbackLView = createAndRenderEmbeddedLView(lView, fallbackTNode, void 0, { dehydratedView });
  addLViewToLContainer(fallbackLContainer, fallbackLView, 0, shouldAddViewToDom(fallbackTNode, dehydratedView));
}
function \u0275\u0275viewQuery(predicate, flags, read) {
  return createViewQuery(predicate, flags, read), \u0275\u0275viewQuery;
}
function \u0275\u0275queryRefresh(queryList) {
  let lView = getLView(), tView = getTView(), queryIndex = getCurrentQueryIndex();
  setCurrentQueryIndex(queryIndex + 1);
  let tQuery = getTQuery(tView, queryIndex);
  if (queryList.dirty && isCreationMode(lView) === ((tQuery.metadata.flags & 2) === 2)) {
    if (tQuery.matches === null) queryList.reset([]);
    else {
      let result = getQueryResults(lView, queryIndex);
      queryList.reset(result, unwrapElementRef), queryList.notifyOnChanges();
    }
    return true;
  }
  return false;
}
function \u0275\u0275loadQuery() {
  return loadQueryInternal(getLView(), getCurrentQueryIndex());
}
function \u0275\u0275viewQuerySignal(target, predicate, flags, read) {
  return bindQueryToSignal(target, createViewQuery(predicate, flags, read)), \u0275\u0275viewQuerySignal;
}
function \u0275\u0275queryAdvance(indexOffset = 1) {
  setCurrentQueryIndex(getCurrentQueryIndex() + indexOffset);
}
function toTStylingRange(prev, next) {
  return prev << 17 | next << 2;
}
function getTStylingRangePrev(tStylingRange) {
  return tStylingRange >> 17 & 32767;
}
function getTStylingRangePrevDuplicate(tStylingRange) {
  return (tStylingRange & 2) == 2;
}
function setTStylingRangePrev(tStylingRange, previous) {
  return tStylingRange & 131071 | previous << 17;
}
function setTStylingRangePrevDuplicate(tStylingRange) {
  return tStylingRange | 2;
}
function getTStylingRangeNext(tStylingRange) {
  return (tStylingRange & 131068) >> 2;
}
function setTStylingRangeNext(tStylingRange, next) {
  return tStylingRange & -131069 | next << 2;
}
function getTStylingRangeNextDuplicate(tStylingRange) {
  return (tStylingRange & 1) === 1;
}
function setTStylingRangeNextDuplicate(tStylingRange) {
  return tStylingRange | 1;
}
function insertTStylingBinding(tData, tNode, tStylingKeyWithStatic, index, isHostBinding, isClassBinding) {
  let tBindings = isClassBinding ? tNode.classBindings : tNode.styleBindings, tmplHead = getTStylingRangePrev(tBindings), tmplTail = getTStylingRangeNext(tBindings);
  tData[index] = tStylingKeyWithStatic;
  let isKeyDuplicateOfStatic = false, tStylingKey;
  if (Array.isArray(tStylingKeyWithStatic)) {
    let staticKeyValueArray = tStylingKeyWithStatic;
    tStylingKey = staticKeyValueArray[1], (tStylingKey === null || keyValueArrayIndexOf(staticKeyValueArray, tStylingKey) > 0) && (isKeyDuplicateOfStatic = true);
  } else tStylingKey = tStylingKeyWithStatic;
  if (isHostBinding) if (tmplTail !== 0) {
    let previousNode = getTStylingRangePrev(tData[tmplHead + 1]);
    tData[index + 1] = toTStylingRange(previousNode, tmplHead), previousNode !== 0 && (tData[previousNode + 1] = setTStylingRangeNext(tData[previousNode + 1], index)), tData[tmplHead + 1] = setTStylingRangePrev(tData[tmplHead + 1], index);
  } else tData[index + 1] = toTStylingRange(tmplHead, 0), tmplHead !== 0 && (tData[tmplHead + 1] = setTStylingRangeNext(tData[tmplHead + 1], index)), tmplHead = index;
  else tData[index + 1] = toTStylingRange(tmplTail, 0), tmplHead === 0 ? tmplHead = index : tData[tmplTail + 1] = setTStylingRangeNext(tData[tmplTail + 1], index), tmplTail = index;
  isKeyDuplicateOfStatic && (tData[index + 1] = setTStylingRangePrevDuplicate(tData[index + 1])), markDuplicates(tData, tStylingKey, index, true), markDuplicates(tData, tStylingKey, index, false), markDuplicateOfResidualStyling(tNode, tStylingKey, tData, index, isClassBinding), tBindings = toTStylingRange(tmplHead, tmplTail), isClassBinding ? tNode.classBindings = tBindings : tNode.styleBindings = tBindings;
}
function markDuplicateOfResidualStyling(tNode, tStylingKey, tData, index, isClassBinding) {
  let residual = isClassBinding ? tNode.residualClasses : tNode.residualStyles;
  residual != null && typeof tStylingKey == "string" && keyValueArrayIndexOf(residual, tStylingKey) >= 0 && (tData[index + 1] = setTStylingRangeNextDuplicate(tData[index + 1]));
}
function markDuplicates(tData, tStylingKey, index, isPrevDir) {
  let tStylingAtIndex = tData[index + 1], isMap = tStylingKey === null, cursor = isPrevDir ? getTStylingRangePrev(tStylingAtIndex) : getTStylingRangeNext(tStylingAtIndex), foundDuplicate = false;
  for (; cursor !== 0 && (foundDuplicate === false || isMap); ) {
    let tStylingValueAtCursor = tData[cursor], tStyleRangeAtCursor = tData[cursor + 1];
    isStylingMatch(tStylingValueAtCursor, tStylingKey) && (foundDuplicate = true, tData[cursor + 1] = isPrevDir ? setTStylingRangeNextDuplicate(tStyleRangeAtCursor) : setTStylingRangePrevDuplicate(tStyleRangeAtCursor)), cursor = isPrevDir ? getTStylingRangePrev(tStyleRangeAtCursor) : getTStylingRangeNext(tStyleRangeAtCursor);
  }
  foundDuplicate && (tData[index + 1] = isPrevDir ? setTStylingRangePrevDuplicate(tStylingAtIndex) : setTStylingRangeNextDuplicate(tStylingAtIndex));
}
function isStylingMatch(tStylingKeyCursor, tStylingKey) {
  return tStylingKeyCursor === null || tStylingKey == null || (Array.isArray(tStylingKeyCursor) ? tStylingKeyCursor[1] : tStylingKeyCursor) === tStylingKey ? true : Array.isArray(tStylingKeyCursor) && typeof tStylingKey == "string" ? keyValueArrayIndexOf(tStylingKeyCursor, tStylingKey) >= 0 : false;
}
var parserState = { textEnd: 0, key: 0, keyEnd: 0, value: 0, valueEnd: 0 };
function getLastParsedKey(text) {
  return text.substring(parserState.key, parserState.keyEnd);
}
function parseClassName(text) {
  return resetParserState(text), parseClassNameNext(text, consumeWhitespace(text, 0, parserState.textEnd));
}
function parseClassNameNext(text, index) {
  let end = parserState.textEnd;
  return end === index ? -1 : (index = parserState.keyEnd = consumeClassToken(text, parserState.key = index, end), consumeWhitespace(text, index, end));
}
function resetParserState(text) {
  parserState.key = 0, parserState.keyEnd = 0, parserState.value = 0, parserState.valueEnd = 0, parserState.textEnd = text.length;
}
function consumeWhitespace(text, startIndex, endIndex) {
  for (; startIndex < endIndex && text.charCodeAt(startIndex) <= 32; ) startIndex++;
  return startIndex;
}
function consumeClassToken(text, startIndex, endIndex) {
  for (; startIndex < endIndex && text.charCodeAt(startIndex) > 32; ) startIndex++;
  return startIndex;
}
function \u0275\u0275styleProp(prop, value, suffix) {
  return checkStylingProperty(prop, value, suffix, false), \u0275\u0275styleProp;
}
function \u0275\u0275classProp(className, value) {
  return checkStylingProperty(className, value, null, true), \u0275\u0275classProp;
}
function \u0275\u0275classMap(classes) {
  checkStylingMap(classKeyValueArraySet, classStringParser, classes, true);
}
function classStringParser(keyValueArray, text) {
  for (let i = parseClassName(text); i >= 0; i = parseClassNameNext(text, i)) keyValueArraySet(keyValueArray, getLastParsedKey(text), true);
}
function checkStylingProperty(prop, value, suffix, isClassBased) {
  let lView = getLView(), tView = getTView(), bindingIndex = incrementBindingIndex(2);
  if (tView.firstUpdatePass && stylingFirstUpdatePass(tView, prop, bindingIndex, isClassBased), value !== NO_CHANGE && bindingUpdated(lView, bindingIndex, value)) {
    let tNode = tView.data[getSelectedIndex()];
    updateStyling(tView, tNode, lView, lView[RENDERER], prop, lView[bindingIndex + 1] = normalizeSuffix(value, suffix), isClassBased, bindingIndex);
  }
}
function checkStylingMap(keyValueArraySet2, stringParser, value, isClassBased) {
  let tView = getTView(), bindingIndex = incrementBindingIndex(2);
  tView.firstUpdatePass && stylingFirstUpdatePass(tView, null, bindingIndex, isClassBased);
  let lView = getLView();
  if (value !== NO_CHANGE && bindingUpdated(lView, bindingIndex, value)) {
    let tNode = tView.data[getSelectedIndex()];
    if (hasStylingInputShadow(tNode, isClassBased) && !isInHostBindings(tView, bindingIndex)) {
      let staticPrefix = isClassBased ? tNode.classesWithoutHost : tNode.stylesWithoutHost;
      staticPrefix !== null && (value = concatStringsWithSpace(staticPrefix, value || "")), setDirectiveInputsWhichShadowsStyling(tView, tNode, lView, value, isClassBased);
    } else updateStylingMap(tView, tNode, lView, lView[RENDERER], lView[bindingIndex + 1], lView[bindingIndex + 1] = toStylingKeyValueArray(keyValueArraySet2, stringParser, value), isClassBased, bindingIndex);
  }
}
function isInHostBindings(tView, bindingIndex) {
  return bindingIndex >= tView.expandoStartIndex;
}
function stylingFirstUpdatePass(tView, tStylingKey, bindingIndex, isClassBased) {
  let tData = tView.data;
  if (tData[bindingIndex + 1] === null) {
    let tNode = tData[getSelectedIndex()], isHostBindings = isInHostBindings(tView, bindingIndex);
    hasStylingInputShadow(tNode, isClassBased) && tStylingKey === null && !isHostBindings && (tStylingKey = false), tStylingKey = wrapInStaticStylingKey(tData, tNode, tStylingKey, isClassBased), insertTStylingBinding(tData, tNode, tStylingKey, bindingIndex, isHostBindings, isClassBased);
  }
}
function wrapInStaticStylingKey(tData, tNode, stylingKey, isClassBased) {
  let hostDirectiveDef = getCurrentDirectiveDef(tData), residual = isClassBased ? tNode.residualClasses : tNode.residualStyles;
  if (hostDirectiveDef === null) (isClassBased ? tNode.classBindings : tNode.styleBindings) === 0 && (stylingKey = collectStylingFromDirectives(null, tData, tNode, stylingKey, isClassBased), stylingKey = collectStylingFromTAttrs(stylingKey, tNode.attrs, isClassBased), residual = null);
  else {
    let directiveStylingLast = tNode.directiveStylingLast;
    if (directiveStylingLast === -1 || tData[directiveStylingLast] !== hostDirectiveDef) if (stylingKey = collectStylingFromDirectives(hostDirectiveDef, tData, tNode, stylingKey, isClassBased), residual === null) {
      let templateStylingKey = getTemplateHeadTStylingKey(tData, tNode, isClassBased);
      templateStylingKey !== void 0 && Array.isArray(templateStylingKey) && (templateStylingKey = collectStylingFromDirectives(null, tData, tNode, templateStylingKey[1], isClassBased), templateStylingKey = collectStylingFromTAttrs(templateStylingKey, tNode.attrs, isClassBased), setTemplateHeadTStylingKey(tData, tNode, isClassBased, templateStylingKey));
    } else residual = collectResidual(tData, tNode, isClassBased);
  }
  return residual !== void 0 && (isClassBased ? tNode.residualClasses = residual : tNode.residualStyles = residual), stylingKey;
}
function getTemplateHeadTStylingKey(tData, tNode, isClassBased) {
  let bindings = isClassBased ? tNode.classBindings : tNode.styleBindings;
  if (getTStylingRangeNext(bindings) !== 0) return tData[getTStylingRangePrev(bindings)];
}
function setTemplateHeadTStylingKey(tData, tNode, isClassBased, tStylingKey) {
  let bindings = isClassBased ? tNode.classBindings : tNode.styleBindings;
  tData[getTStylingRangePrev(bindings)] = tStylingKey;
}
function collectResidual(tData, tNode, isClassBased) {
  let residual, directiveEnd = tNode.directiveEnd;
  for (let i = 1 + tNode.directiveStylingLast; i < directiveEnd; i++) {
    let attrs = tData[i].hostAttrs;
    residual = collectStylingFromTAttrs(residual, attrs, isClassBased);
  }
  return collectStylingFromTAttrs(residual, tNode.attrs, isClassBased);
}
function collectStylingFromDirectives(hostDirectiveDef, tData, tNode, stylingKey, isClassBased) {
  let currentDirective = null, directiveEnd = tNode.directiveEnd, directiveStylingLast = tNode.directiveStylingLast;
  for (directiveStylingLast === -1 ? directiveStylingLast = tNode.directiveStart : directiveStylingLast++; directiveStylingLast < directiveEnd && (currentDirective = tData[directiveStylingLast], stylingKey = collectStylingFromTAttrs(stylingKey, currentDirective.hostAttrs, isClassBased), currentDirective !== hostDirectiveDef); ) directiveStylingLast++;
  return hostDirectiveDef !== null && (tNode.directiveStylingLast = directiveStylingLast), stylingKey;
}
function collectStylingFromTAttrs(stylingKey, attrs, isClassBased) {
  let desiredMarker = isClassBased ? 1 : 2, currentMarker = -1;
  if (attrs !== null) for (let i = 0; i < attrs.length; i++) {
    let item = attrs[i];
    typeof item == "number" ? currentMarker = item : currentMarker === desiredMarker && (Array.isArray(stylingKey) || (stylingKey = stylingKey === void 0 ? [] : ["", stylingKey]), keyValueArraySet(stylingKey, item, isClassBased ? true : attrs[++i]));
  }
  return stylingKey === void 0 ? null : stylingKey;
}
function toStylingKeyValueArray(keyValueArraySet2, stringParser, value) {
  if (value == null || value === "") return EMPTY_ARRAY;
  let styleKeyValueArray = [], unwrappedValue = unwrapSafeValue(value);
  if (Array.isArray(unwrappedValue)) for (let i = 0; i < unwrappedValue.length; i++) keyValueArraySet2(styleKeyValueArray, unwrappedValue[i], true);
  else if (unwrappedValue instanceof Set) for (let current of unwrappedValue) keyValueArraySet2(styleKeyValueArray, current, true);
  else if (typeof unwrappedValue == "object") for (let key in unwrappedValue) Object.hasOwn(unwrappedValue, key) && keyValueArraySet2(styleKeyValueArray, key, unwrappedValue[key]);
  else typeof unwrappedValue == "string" && stringParser(styleKeyValueArray, unwrappedValue);
  return styleKeyValueArray;
}
function classKeyValueArraySet(keyValueArray, key, value) {
  let stringKey = String(key);
  stringKey !== "" && !stringKey.includes(" ") && keyValueArraySet(keyValueArray, stringKey, value);
}
function updateStylingMap(tView, tNode, lView, renderer, oldKeyValueArray, newKeyValueArray, isClassBased, bindingIndex) {
  oldKeyValueArray === NO_CHANGE && (oldKeyValueArray = EMPTY_ARRAY);
  let oldIndex = 0, newIndex = 0, oldKey = 0 < oldKeyValueArray.length ? oldKeyValueArray[0] : null, newKey = 0 < newKeyValueArray.length ? newKeyValueArray[0] : null;
  for (; oldKey !== null || newKey !== null; ) {
    let oldValue = oldIndex < oldKeyValueArray.length ? oldKeyValueArray[oldIndex + 1] : void 0, newValue = newIndex < newKeyValueArray.length ? newKeyValueArray[newIndex + 1] : void 0, setKey = null, setValue;
    oldKey === newKey ? (oldIndex += 2, newIndex += 2, oldValue !== newValue && (setKey = newKey, setValue = newValue)) : newKey === null || oldKey !== null && oldKey < newKey ? (oldIndex += 2, setKey = oldKey) : (newIndex += 2, setKey = newKey, setValue = newValue), setKey !== null && updateStyling(tView, tNode, lView, renderer, setKey, setValue, isClassBased, bindingIndex), oldKey = oldIndex < oldKeyValueArray.length ? oldKeyValueArray[oldIndex] : null, newKey = newIndex < newKeyValueArray.length ? newKeyValueArray[newIndex] : null;
  }
}
function updateStyling(tView, tNode, lView, renderer, prop, value, isClassBased, bindingIndex) {
  if (!(tNode.type & 3)) return;
  let tData = tView.data, tRange = tData[bindingIndex + 1], higherPriorityValue = getTStylingRangeNextDuplicate(tRange) ? findStylingValue(tData, tNode, lView, prop, getTStylingRangeNext(tRange), isClassBased) : void 0;
  if (!isStylingValuePresent(higherPriorityValue)) {
    isStylingValuePresent(value) || getTStylingRangePrevDuplicate(tRange) && (value = findStylingValue(tData, null, lView, prop, bindingIndex, isClassBased));
    let rNode = getNativeByIndex(getSelectedIndex(), lView);
    applyStyling(renderer, isClassBased, rNode, prop, value);
  }
}
function findStylingValue(tData, tNode, lView, prop, index, isClassBased) {
  let isPrevDirection = tNode === null, value;
  for (; index > 0; ) {
    let rawKey = tData[index], containsStatics = Array.isArray(rawKey), key = containsStatics ? rawKey[1] : rawKey, isStylingMap = key === null, valueAtLViewIndex = lView[index + 1];
    valueAtLViewIndex === NO_CHANGE && (valueAtLViewIndex = isStylingMap ? EMPTY_ARRAY : void 0);
    let currentValue = isStylingMap ? keyValueArrayGet(valueAtLViewIndex, prop) : key === prop ? valueAtLViewIndex : void 0;
    if (containsStatics && !isStylingValuePresent(currentValue) && (currentValue = keyValueArrayGet(rawKey, prop)), isStylingValuePresent(currentValue) && (value = currentValue, isPrevDirection)) return value;
    let tRange = tData[index + 1];
    index = isPrevDirection ? getTStylingRangePrev(tRange) : getTStylingRangeNext(tRange);
  }
  if (tNode !== null) {
    let residual = isClassBased ? tNode.residualClasses : tNode.residualStyles;
    residual != null && (value = keyValueArrayGet(residual, prop));
  }
  return value;
}
function isStylingValuePresent(value) {
  return value !== void 0;
}
function normalizeSuffix(value, suffix) {
  return value == null || value === "" || (typeof suffix == "string" ? value = unwrapSafeValue(value) + suffix : typeof value == "object" && (value = stringify(unwrapSafeValue(value)))), value;
}
function hasStylingInputShadow(tNode, isClassBased) {
  return (tNode.flags & (isClassBased ? 8 : 16)) !== 0;
}
function \u0275\u0275text(index, value = "") {
  let lView = getLView(), tView = getTView(), adjustedIndex = index + HEADER_OFFSET, tNode = tView.firstCreatePass ? getOrCreateTNode(tView, adjustedIndex, 1, value, null) : tView.data[adjustedIndex], textNative = _locateOrCreateTextNode(tView, lView, tNode, value);
  lView[adjustedIndex] = textNative, wasLastNodeCreated() && appendChild(tView, lView, textNative, tNode), setCurrentTNode(tNode, false);
}
var _locateOrCreateTextNode = (tView, lView, tNode, value) => (lastNodeWasCreated(true), createTextNode(lView[RENDERER], value));
function interpolation1(lView, prefix, v0, suffix = "") {
  return bindingUpdated(lView, nextBindingIndex(), v0) ? prefix + renderStringify(v0) + suffix : NO_CHANGE;
}
function interpolation2(lView, prefix, v0, i0, v1, suffix = "") {
  let bindingIndex = getBindingIndex(), different = bindingUpdated2(lView, bindingIndex, v0, v1);
  return incrementBindingIndex(2), different ? prefix + renderStringify(v0) + i0 + renderStringify(v1) + suffix : NO_CHANGE;
}
function \u0275\u0275textInterpolate(v0) {
  return \u0275\u0275textInterpolate1("", v0), \u0275\u0275textInterpolate;
}
function \u0275\u0275textInterpolate1(prefix, v0, suffix) {
  let lView = getLView(), interpolated = interpolation1(lView, prefix, v0, suffix);
  return interpolated !== NO_CHANGE && textBindingInternal(lView, getSelectedIndex(), interpolated), \u0275\u0275textInterpolate1;
}
function \u0275\u0275textInterpolate2(prefix, v0, i0, v1, suffix) {
  let lView = getLView(), interpolated = interpolation2(lView, prefix, v0, i0, v1, suffix);
  return interpolated !== NO_CHANGE && textBindingInternal(lView, getSelectedIndex(), interpolated), \u0275\u0275textInterpolate2;
}
function textBindingInternal(lView, index, value) {
  let element = getNativeByIndex(index, lView);
  updateTextNode(lView[RENDERER], element, value);
}
function \u0275\u0275twoWayProperty(propName, value, sanitizer) {
  isWritableSignal(value) && (value = value());
  let lView = getLView(), bindingIndex = nextBindingIndex();
  if (bindingUpdated(lView, bindingIndex, value)) {
    let tView = getTView(), tNode = getSelectedTNode();
    setPropertyAndInputs(tNode, lView, propName, value, lView[RENDERER], sanitizer);
  }
  return \u0275\u0275twoWayProperty;
}
function \u0275\u0275twoWayBindingSet(target, value) {
  let canWrite = isWritableSignal(target);
  return canWrite && target.set(value), canWrite;
}
function \u0275\u0275twoWayListener(eventName, listenerFn) {
  let lView = getLView(), tView = getTView(), tNode = getCurrentTNode();
  return listenerInternal(tView, lView, lView[RENDERER], tNode, eventName, listenerFn), \u0275\u0275twoWayListener;
}
function providersResolver(def, providers, isViewProviders) {
  let tView = getTView();
  tView.firstCreatePass && resolveProvider(providers, tView.data, tView.blueprint, isComponentDef(def), isViewProviders);
}
function resolveProvider(provider, tInjectables, lInjectablesBlueprint, isComponent, isViewProvider) {
  if (provider = resolveForwardRef(provider), Array.isArray(provider)) for (let i = 0; i < provider.length; i++) resolveProvider(provider[i], tInjectables, lInjectablesBlueprint, isComponent, isViewProvider);
  else {
    let tView = getTView(), lView = getLView(), tNode = getCurrentTNode(), token = isTypeProvider(provider) ? provider : resolveForwardRef(provider.provide), providerFactory = providerToFactory(provider), beginIndex = tNode.providerIndexes & 1048575, endIndex = tNode.directiveStart, cptViewProvidersCount = tNode.providerIndexes >> 20;
    if (isTypeProvider(provider) || !provider.multi) {
      let factory = new NodeInjectorFactory(providerFactory, isViewProvider, \u0275\u0275directiveInject, null), existingFactoryIndex = indexOf(token, tInjectables, isViewProvider ? beginIndex : beginIndex + cptViewProvidersCount, endIndex);
      existingFactoryIndex === -1 ? (diPublicInInjector(getOrCreateNodeInjectorForNode(tNode, lView), tView, token), registerDestroyHooksIfSupported(tView, provider, tInjectables.length), tInjectables.push(token), tNode.directiveStart++, tNode.directiveEnd++, isViewProvider && (tNode.providerIndexes += 1048576), lInjectablesBlueprint.push(factory), lView.push(factory)) : (lInjectablesBlueprint[existingFactoryIndex] = factory, lView[existingFactoryIndex] = factory);
    } else {
      let existingProvidersFactoryIndex = indexOf(token, tInjectables, beginIndex + cptViewProvidersCount, endIndex), existingViewProvidersFactoryIndex = indexOf(token, tInjectables, beginIndex, beginIndex + cptViewProvidersCount), doesProvidersFactoryExist = existingProvidersFactoryIndex >= 0 && lInjectablesBlueprint[existingProvidersFactoryIndex], doesViewProvidersFactoryExist = existingViewProvidersFactoryIndex >= 0 && lInjectablesBlueprint[existingViewProvidersFactoryIndex];
      if (isViewProvider && !doesViewProvidersFactoryExist || !isViewProvider && !doesProvidersFactoryExist) {
        diPublicInInjector(getOrCreateNodeInjectorForNode(tNode, lView), tView, token);
        let factory = multiFactory(isViewProvider ? multiViewProvidersFactoryResolver : multiProvidersFactoryResolver, lInjectablesBlueprint.length, isViewProvider, isComponent, providerFactory, provider);
        !isViewProvider && doesViewProvidersFactoryExist && (lInjectablesBlueprint[existingViewProvidersFactoryIndex].providerFactory = factory), registerDestroyHooksIfSupported(tView, provider, tInjectables.length, 0), tInjectables.push(token), tNode.directiveStart++, tNode.directiveEnd++, isViewProvider && (tNode.providerIndexes += 1048576), lInjectablesBlueprint.push(factory), lView.push(factory);
      } else {
        let indexInFactory = multiFactoryAdd(lInjectablesBlueprint[isViewProvider ? existingViewProvidersFactoryIndex : existingProvidersFactoryIndex], providerFactory, !isViewProvider && isComponent);
        registerDestroyHooksIfSupported(tView, provider, existingProvidersFactoryIndex > -1 ? existingProvidersFactoryIndex : existingViewProvidersFactoryIndex, indexInFactory);
      }
      !isViewProvider && isComponent && doesViewProvidersFactoryExist && lInjectablesBlueprint[existingViewProvidersFactoryIndex].componentProviders++;
    }
  }
}
function registerDestroyHooksIfSupported(tView, provider, contextIndex, indexInFactory) {
  let providerIsTypeProvider = isTypeProvider(provider), providerIsClassProvider = isClassProvider(provider);
  if (providerIsTypeProvider || providerIsClassProvider) {
    let ngOnDestroy = (providerIsClassProvider ? resolveForwardRef(provider.useClass) : provider).prototype.ngOnDestroy;
    if (ngOnDestroy) {
      let hooks = tView.destroyHooks || (tView.destroyHooks = []);
      if (!providerIsTypeProvider && provider.multi) {
        let existingCallbacksIndex = hooks.indexOf(contextIndex);
        existingCallbacksIndex === -1 ? hooks.push(contextIndex, [indexInFactory, ngOnDestroy]) : hooks[existingCallbacksIndex + 1].push(indexInFactory, ngOnDestroy);
      } else hooks.push(contextIndex, ngOnDestroy);
    }
  }
}
function multiFactoryAdd(multiFactory2, factory, isComponentProvider) {
  return isComponentProvider && multiFactory2.componentProviders++, multiFactory2.multi.push(factory) - 1;
}
function indexOf(item, arr, begin, end) {
  for (let i = begin; i < end; i++) if (arr[i] === item) return i;
  return -1;
}
function multiProvidersFactoryResolver(_, flags, tData, lData, tNode) {
  return multiResolve(this.multi, []);
}
function multiViewProvidersFactoryResolver(_, _flags, _tData, lView, tNode) {
  let factories = this.multi, result;
  if (this.providerFactory) {
    let componentCount = this.providerFactory.componentProviders, multiProviders = getNodeInjectable(lView, lView[TVIEW], this.providerFactory.index, tNode);
    result = multiProviders.slice(0, componentCount), multiResolve(factories, result);
    for (let i = componentCount; i < multiProviders.length; i++) result.push(multiProviders[i]);
  } else result = [], multiResolve(factories, result);
  return result;
}
function multiResolve(factories, result) {
  for (let i = 0; i < factories.length; i++) {
    let factory = factories[i];
    result.push(factory());
  }
  return result;
}
function multiFactory(factoryFn, index, isViewProvider, isComponent, f, provider) {
  let factory = new NodeInjectorFactory(factoryFn, isViewProvider, \u0275\u0275directiveInject, null);
  return factory.multi = [], factory.index = index, factory.componentProviders = 0, multiFactoryAdd(factory, f, isComponent && !isViewProvider), factory;
}
function \u0275\u0275ProvidersFeature(providers, viewProviders) {
  return (definition) => {
    definition.providersResolver = (def, processProvidersFn) => providersResolver(def, processProvidersFn ? processProvidersFn(providers) : providers, false), viewProviders && (definition.viewProvidersResolver = (def, processProvidersFn) => providersResolver(def, processProvidersFn ? processProvidersFn(viewProviders) : viewProviders, true));
  };
}
function getPureFunctionReturnValue(lView, returnValueIndex) {
  let lastReturnValue = lView[returnValueIndex];
  return lastReturnValue === NO_CHANGE ? void 0 : lastReturnValue;
}
function pureFunction2Internal(lView, bindingRoot, slotOffset, pureFn, exp1, exp2, thisArg) {
  let bindingIndex = bindingRoot + slotOffset;
  return bindingUpdated2(lView, bindingIndex, exp1, exp2) ? updateBinding(lView, bindingIndex + 2, thisArg ? pureFn.call(thisArg, exp1, exp2) : pureFn(exp1, exp2)) : getPureFunctionReturnValue(lView, bindingIndex + 2);
}
function \u0275\u0275pipe(index, pipeName) {
  let tView = getTView(), pipeDef, adjustedIndex = index + HEADER_OFFSET;
  tView.firstCreatePass ? (pipeDef = getPipeDef2(pipeName, tView.pipeRegistry), tView.data[adjustedIndex] = pipeDef, pipeDef.onDestroy && (tView.destroyHooks ??= []).push(adjustedIndex, pipeDef.onDestroy)) : pipeDef = tView.data[adjustedIndex];
  let pipeFactory = pipeDef.factory || (pipeDef.factory = getFactoryDef(pipeDef.type, true)), previousInjectorProfilerContext, previousInjectImplementation = setInjectImplementation(\u0275\u0275directiveInject);
  try {
    let previousIncludeViewProviders = setIncludeViewProviders(false), pipeInstance = pipeFactory();
    return setIncludeViewProviders(previousIncludeViewProviders), store(tView, getLView(), adjustedIndex, pipeInstance), pipeInstance;
  } finally {
    setInjectImplementation(previousInjectImplementation);
  }
}
function getPipeDef2(name, registry) {
  if (registry) for (let i = registry.length - 1; i >= 0; i--) {
    let pipeDef = registry[i];
    if (name === pipeDef.name) return pipeDef;
  }
}
function \u0275\u0275pipeBind2(index, slotOffset, v1, v2) {
  let adjustedIndex = index + HEADER_OFFSET, lView = getLView(), pipeInstance = load(lView, adjustedIndex);
  return isPure(lView, adjustedIndex) ? pureFunction2Internal(lView, getBindingRoot(), slotOffset, pipeInstance.transform, v1, v2, pipeInstance) : pipeInstance.transform(v1, v2);
}
function isPure(lView, index) {
  return lView[TVIEW].data[index].pure;
}
var ChangeDetectionSchedulerImpl = (() => {
  class ChangeDetectionSchedulerImpl2 {
    applicationErrorHandler = inject2(INTERNAL_APPLICATION_ERROR_HANDLER);
    appRef = inject2(ApplicationRef);
    taskService = inject2(PendingTasksInternal);
    ngZone = inject2(NgZone);
    zonelessEnabled = inject2(ZONELESS_ENABLED);
    tracing = inject2(TracingService, { optional: true });
    zoneIsDefined = typeof Zone < "u" && !!Zone.root.run;
    schedulerTickApplyArgs = [{ data: { __scheduler_tick__: true } }];
    subscriptions = new Subscription();
    angularZoneId = this.zoneIsDefined ? this.ngZone._inner?.get(angularZoneInstanceIdProperty) : null;
    scheduleInRootZone = !this.zonelessEnabled && this.zoneIsDefined && (inject2(SCHEDULE_IN_ROOT_ZONE, { optional: true }) ?? false);
    cancelScheduledCallback = null;
    useMicrotaskScheduler = false;
    runningTick = false;
    pendingRenderTaskId = null;
    constructor() {
      this.subscriptions.add(this.appRef.afterTick.subscribe(() => {
        let task = this.taskService.add();
        if (!this.runningTick && (this.cleanup(), !this.zonelessEnabled || this.appRef.includeAllTestViews)) {
          this.taskService.remove(task);
          return;
        }
        this.switchToMicrotaskScheduler(), this.taskService.remove(task);
      })), this.subscriptions.add(this.ngZone.onUnstable.subscribe(() => {
        this.runningTick || this.cleanup();
      }));
    }
    switchToMicrotaskScheduler() {
      this.ngZone.runOutsideAngular(() => {
        let task = this.taskService.add();
        this.useMicrotaskScheduler = true, queueMicrotask(() => {
          this.useMicrotaskScheduler = false, this.taskService.remove(task);
        });
      });
    }
    notify(source) {
      if (!this.zonelessEnabled && source === 5) return;
      switch (source) {
        case 0:
        case 2: {
          this.appRef.dirtyFlags |= 2;
          break;
        }
        case 3:
        case 4:
        case 5:
        case 1: {
          this.appRef.dirtyFlags |= 4;
          break;
        }
        case 6: {
          this.appRef.dirtyFlags |= 2;
          break;
        }
        case 12: {
          this.appRef.dirtyFlags |= 16;
          break;
        }
        case 13: {
          this.appRef.dirtyFlags |= 2;
          break;
        }
        case 11:
          break;
        default:
          this.appRef.dirtyFlags |= 8;
      }
      if (this.appRef.tracingSnapshot = this.tracing?.snapshot(this.appRef.tracingSnapshot) ?? null, !this.shouldScheduleTick()) return;
      let scheduleCallback = this.useMicrotaskScheduler ? scheduleCallbackWithMicrotask : scheduleCallbackWithRafRace;
      this.pendingRenderTaskId = this.taskService.add(), this.scheduleInRootZone ? this.cancelScheduledCallback = Zone.root.run(() => scheduleCallback(() => this.tick())) : this.cancelScheduledCallback = this.ngZone.runOutsideAngular(() => scheduleCallback(() => this.tick()));
    }
    shouldScheduleTick() {
      return !(this.appRef.destroyed || this.pendingRenderTaskId !== null || this.runningTick || this.appRef._runningTick || !this.zonelessEnabled && this.zoneIsDefined && Zone.current.get(angularZoneInstanceIdProperty + this.angularZoneId));
    }
    tick() {
      if (this.runningTick || this.appRef.destroyed) return;
      if (this.appRef.dirtyFlags === 0) {
        this.cleanup();
        return;
      }
      !this.zonelessEnabled && this.appRef.dirtyFlags & 7 && (this.appRef.dirtyFlags |= 1);
      let task = this.taskService.add();
      try {
        this.ngZone.run(() => {
          this.runningTick = true, this.appRef._tick();
        }, void 0, this.schedulerTickApplyArgs);
      } catch (e) {
        this.applicationErrorHandler(e);
      } finally {
        this.taskService.remove(task), this.cleanup();
      }
    }
    ngOnDestroy() {
      this.subscriptions.unsubscribe(), this.cleanup();
    }
    cleanup() {
      if (this.runningTick = false, this.cancelScheduledCallback?.(), this.cancelScheduledCallback = null, this.pendingRenderTaskId !== null) {
        let taskId = this.pendingRenderTaskId;
        this.pendingRenderTaskId = null, this.taskService.remove(taskId);
      }
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ChangeDetectionSchedulerImpl2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: ChangeDetectionSchedulerImpl2, factory: ChangeDetectionSchedulerImpl2.\u0275fac });
  }
  return ChangeDetectionSchedulerImpl2;
})();
function provideZonelessChangeDetectionInternal() {
  return [{ provide: ChangeDetectionScheduler, useExisting: ChangeDetectionSchedulerImpl }, { provide: NgZone, useClass: NoopNgZone }, { provide: ZONELESS_ENABLED, useValue: true }];
}
var Compiler = (() => {
  class Compiler2 {
    compileModuleSync(moduleType) {
      return new NgModuleFactory2(moduleType);
    }
    compileModuleAsync(moduleType) {
      return Promise.resolve(this.compileModuleSync(moduleType));
    }
    clearCache() {
    }
    clearCacheFor(type) {
    }
    getModuleId(moduleType) {
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Compiler2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: Compiler2, factory: Compiler2.\u0275fac });
  }
  return Compiler2;
})();
function getGlobalLocale() {
  return typeof $localize < "u" && $localize.locale || DEFAULT_LOCALE_ID;
}
var LOCALE_ID = new InjectionToken("", { factory: () => inject2(LOCALE_ID, { optional: true, skipSelf: true }) || getGlobalLocale() });
var OutputEmitterRef = class {
  destroyed = false;
  listeners = null;
  errorHandler = inject2(ErrorHandler, { optional: true });
  isEmitting = false;
  hasNullListeners = false;
  destroyRef = inject2(DestroyRef);
  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true, this.listeners = null;
    });
  }
  subscribe(callback) {
    if (this.destroyed) throw new RuntimeError(953, false);
    return (this.listeners ??= []).push(callback), { unsubscribe: () => {
      let index = this.listeners ? this.listeners.indexOf(callback) : -1;
      index > -1 && (this.isEmitting ? (this.hasNullListeners = true, this.listeners[index] = null) : this.listeners.splice(index, 1));
    } };
  }
  emit(value) {
    if (this.destroyed) {
      console.warn(formatRuntimeError(953, false));
      return;
    }
    if (this.listeners === null) return;
    this.isEmitting = true;
    let previousConsumer = setActiveConsumer(null);
    try {
      for (let listenerFn of this.listeners) try {
        listenerFn !== null && listenerFn(value);
      } catch (err) {
        this.errorHandler?.handleError(err);
      }
    } finally {
      this.hasNullListeners && (this.hasNullListeners = false, this.listeners && removeNullValues(this.listeners)), setActiveConsumer(previousConsumer), this.isEmitting = false;
    }
  }
};
function removeNullValues(arr) {
  let i = arr.length - 1;
  for (; i > -1; ) arr[i] === null && arr.splice(i, 1), i--;
}
function computed(computation, options) {
  return createComputed(computation, options?.equal);
}
function untracked2(nonReactiveReadsFn) {
  return untracked(nonReactiveReadsFn);
}
var ResourceParamsStatus = class _ResourceParamsStatus extends Error {
  _brand;
  constructor(msg) {
    super(msg);
  }
  static IDLE = new _ResourceParamsStatus("IDLE");
  static LOADING = new _ResourceParamsStatus("LOADING");
}, identityFn = (v) => v;
function linkedSignal(optionsOrComputation, options) {
  if (typeof optionsOrComputation == "function") {
    let getter = createLinkedSignal(optionsOrComputation, identityFn, options?.equal);
    return upgradeLinkedSignalGetter(getter, options?.debugName, options?.set);
  } else {
    let getter = createLinkedSignal(optionsOrComputation.source, optionsOrComputation.computation, optionsOrComputation.equal);
    return upgradeLinkedSignalGetter(getter, optionsOrComputation.debugName, optionsOrComputation.set);
  }
}
function upgradeLinkedSignalGetter(getter, debugName, customSet) {
  let node = getter[SIGNAL], upgradedGetter = getter;
  if (customSet !== void 0) {
    let rawSet = (newValue) => linkedSignalSetFn(node, newValue);
    upgradedGetter.set = (newValue) => customSet(newValue, rawSet), upgradedGetter.update = (updateFn) => customSet(updateFn(untracked2(getter)), rawSet);
  } else upgradedGetter.set = (newValue) => linkedSignalSetFn(node, newValue), upgradedGetter.update = (updateFn) => linkedSignalUpdateFn(node, updateFn);
  return upgradedGetter.asReadonly = signalAsReadonlyFn.bind(getter), upgradedGetter;
}
function createInputSignal(initialValue, options) {
  let node = Object.create(INPUT_SIGNAL_NODE);
  node.value = initialValue, node.transformFn = options?.transform;
  function inputValueFn() {
    if (producerAccessed(node), node.value === REQUIRED_UNSET_VALUE) {
      let message = null;
      throw new RuntimeError(-950, message);
    }
    return node.value;
  }
  return inputValueFn[SIGNAL] = node, inputValueFn;
}
function maybeUnwrapDefaultExport(input2) {
  return isWrappedDefaultExport(input2) ? input2.default : input2;
}
function isWrappedDefaultExport(value) {
  return value && typeof value == "object" && "default" in value;
}
function output(opts) {
  return new OutputEmitterRef();
}
function inputFunction(initialValue, opts) {
  return createInputSignal(initialValue, opts);
}
function inputRequiredFunction(opts) {
  return createInputSignal(REQUIRED_UNSET_VALUE, opts);
}
var input = (inputFunction.required = inputRequiredFunction, inputFunction);
function createModelSignal(initialValue, opts) {
  let node = Object.create(INPUT_SIGNAL_NODE), emitterRef = new OutputEmitterRef();
  node.value = initialValue;
  function getter() {
    return producerAccessed(node), assertModelSet(node.value), node.value;
  }
  return getter[SIGNAL] = node, getter.asReadonly = signalAsReadonlyFn.bind(getter), getter.set = (newValue) => {
    node.equal(node.value, newValue) || (signalSetFn(node, newValue), emitterRef.emit(newValue));
  }, getter.update = (updateFn) => {
    assertModelSet(node.value), getter.set(updateFn(node.value));
  }, getter.subscribe = emitterRef.subscribe.bind(emitterRef), getter.destroyRef = emitterRef.destroyRef, getter;
}
function assertModelSet(value) {
  if (value === REQUIRED_UNSET_VALUE) throw new RuntimeError(952, false);
}
function modelFunction(initialValue, opts) {
  return createModelSignal(initialValue, opts);
}
function modelRequiredFunction(opts) {
  return createModelSignal(REQUIRED_UNSET_VALUE, opts);
}
var model = (modelFunction.required = modelRequiredFunction, modelFunction);
function viewChildFn(locator, opts) {
  return createSingleResultOptionalQuerySignalFn(opts);
}
function viewChildRequiredFn(locator, opts) {
  return createSingleResultRequiredQuerySignalFn(opts);
}
var viewChild = (viewChildFn.required = viewChildRequiredFn, viewChildFn);
function viewChildren(locator, opts) {
  return createMultiResultQuerySignalFn(opts);
}
var APPLICATION_IS_STABLE_TIMEOUT = 1e4;
var STABILITY_WARNING_THRESHOLD = APPLICATION_IS_STABLE_TIMEOUT - 1e3;
var ChangeDetectorRef = /* @__PURE__ */ (() => {
  class ChangeDetectorRef2 {
    static __NG_ELEMENT_ID__ = injectChangeDetectorRef;
  }
  return ChangeDetectorRef2;
})();
function injectChangeDetectorRef(flags) {
  return createViewRef(getCurrentTNode(), getLView(), (flags & 16) === 16);
}
function createViewRef(tNode, lView, isPipe) {
  if (isComponentHost(tNode) && !isPipe) {
    let componentView = getComponentLViewByIndex(tNode.index, lView);
    return new ViewRef(componentView, componentView);
  } else if (tNode.type & 175) {
    let hostComponentView = lView[DECLARATION_COMPONENT_VIEW];
    return new ViewRef(hostComponentView, lView);
  }
  return null;
}
var PLATFORM_DESTROY_LISTENERS = new InjectionToken(""), ENABLE_ROOT_COMPONENT_BOOTSTRAP = new InjectionToken("");
function isApplicationBootstrapConfig(config2) {
  return !config2.moduleRef;
}
function bootstrap(config2) {
  let envInjector = isApplicationBootstrapConfig(config2) ? config2.r3Injector : config2.moduleRef.injector, ngZone = envInjector.get(NgZone);
  return ngZone.run(() => {
    isApplicationBootstrapConfig(config2) ? config2.r3Injector.resolveInjectorInitializers() : config2.moduleRef.resolveInjectorInitializers();
    let exceptionHandler = envInjector.get(INTERNAL_APPLICATION_ERROR_HANDLER), onErrorSubscription;
    if (ngZone.runOutsideAngular(() => {
      onErrorSubscription = ngZone.onError.subscribe({ next: exceptionHandler });
    }), isApplicationBootstrapConfig(config2)) {
      let destroyListener = () => envInjector.destroy(), onPlatformDestroyListeners = config2.platformInjector.get(PLATFORM_DESTROY_LISTENERS);
      onPlatformDestroyListeners.add(destroyListener), envInjector.onDestroy(() => {
        onErrorSubscription.unsubscribe(), onPlatformDestroyListeners.delete(destroyListener);
      });
    } else {
      let destroyListener = () => config2.moduleRef.destroy(), onPlatformDestroyListeners = config2.platformInjector.get(PLATFORM_DESTROY_LISTENERS);
      onPlatformDestroyListeners.add(destroyListener), config2.moduleRef.onDestroy(() => {
        remove(config2.allPlatformModules, config2.moduleRef), onErrorSubscription.unsubscribe(), onPlatformDestroyListeners.delete(destroyListener);
      });
    }
    return _callAndReportToErrorHandler(exceptionHandler, ngZone, () => {
      let pendingTasks = envInjector.get(PendingTasksInternal), taskId = pendingTasks.add(), initStatus = envInjector.get(ApplicationInitStatus);
      return initStatus.runInitializers(), initStatus.donePromise.then(() => {
        let localeId = envInjector.get(LOCALE_ID, DEFAULT_LOCALE_ID);
        if (setLocaleId(localeId || DEFAULT_LOCALE_ID), !envInjector.get(ENABLE_ROOT_COMPONENT_BOOTSTRAP, true)) return isApplicationBootstrapConfig(config2) ? envInjector.get(ApplicationRef) : (config2.allPlatformModules.push(config2.moduleRef), config2.moduleRef);
        if (isApplicationBootstrapConfig(config2)) {
          let appRef = envInjector.get(ApplicationRef);
          return config2.rootComponent !== void 0 && appRef.bootstrap(config2.rootComponent), appRef;
        } else return moduleBootstrapImpl?.(config2.moduleRef, config2.allPlatformModules), config2.moduleRef;
      }).finally(() => {
        pendingTasks.remove(taskId);
      });
    });
  });
}
var moduleBootstrapImpl;
function _callAndReportToErrorHandler(errorHandler2, ngZone, callback) {
  try {
    let result = callback();
    return isPromise2(result) ? result.catch((e) => {
      throw ngZone.runOutsideAngular(() => errorHandler2(e)), e;
    }) : result;
  } catch (e) {
    throw ngZone.runOutsideAngular(() => errorHandler2(e)), e;
  }
}
var _platformInjector = null;
function createPlatformInjector(providers = [], name) {
  return Injector.create({ name, providers: [{ provide: INJECTOR_SCOPE, useValue: "platform" }, { provide: PLATFORM_DESTROY_LISTENERS, useValue: /* @__PURE__ */ new Set([() => _platformInjector = null]) }, ...providers] });
}
function createOrReusePlatformInjector(providers = []) {
  if (_platformInjector) return _platformInjector;
  let injector = createPlatformInjector(providers);
  return _platformInjector = injector, publishSignalConfiguration(), runPlatformInitializers(injector), injector;
}
function runPlatformInitializers(injector) {
  let inits = injector.get(PLATFORM_INITIALIZER, null);
  runInInjectionContext(injector, () => {
    inits?.forEach((init) => init());
  });
}
function internalCreateApplication(config2) {
  let { rootComponent, appProviders, platformProviders, platformRef } = config2;
  profiler(ProfilerEvent.BootstrapApplicationStart);
  try {
    let platformInjector = platformRef?.injector ?? createOrReusePlatformInjector(platformProviders), allAppProviders = [provideZonelessChangeDetectionInternal(), errorHandlerEnvironmentInitializer, ...appProviders || []], adapter = new EnvironmentNgModuleRefAdapter({ providers: allAppProviders, parent: platformInjector, debugName: "", runEnvironmentInitializers: false });
    return bootstrap({ r3Injector: adapter.injector, platformInjector, rootComponent });
  } catch (e) {
    return Promise.reject(e);
  } finally {
    profiler(ProfilerEvent.BootstrapApplicationEnd);
  }
}
function booleanAttribute(value) {
  return typeof value == "boolean" ? value : value != null && value !== "false";
}
function numberAttribute(value, fallbackValue = NaN) {
  return !isNaN(parseFloat(value)) && !isNaN(Number(value)) ? Number(value) : fallbackValue;
}
var NOT_SET = /* @__PURE__ */ Symbol("NOT_SET"), EMPTY_CLEANUP_SET = /* @__PURE__ */ new Set(), AFTER_RENDER_PHASE_EFFECT_NODE = __spreadProps(__spreadValues({}, SIGNAL_NODE), { kind: "afterRenderEffectPhase", consumerIsAlwaysLive: true, consumerAllowSignalWrites: true, value: NOT_SET, cleanup: null, consumerMarkedDirty() {
  if (this.sequence.impl.executing) {
    if (this.sequence.lastPhase === null || this.sequence.lastPhase < this.phase) return;
    this.sequence.erroredOrDestroyed = true;
  }
  this.sequence.scheduler.notify(7);
}, phaseFn(previousValue) {
  if (this.sequence.lastPhase = this.phase, !this.dirty) return this.signal;
  if (this.dirty = false, this.value !== NOT_SET && !consumerPollProducersForChange(this)) return this.signal;
  try {
    for (let cleanupFn of this.cleanup ?? EMPTY_CLEANUP_SET) cleanupFn();
  } finally {
    this.cleanup?.clear();
  }
  let args = [];
  previousValue !== void 0 && args.push(previousValue), args.push(this.registerCleanupFn);
  let prevConsumer = consumerBeforeComputation(this), newValue;
  try {
    newValue = this.userFn.apply(null, args);
  } finally {
    consumerAfterComputation(this, prevConsumer);
  }
  return (this.value === NOT_SET || !this.equal(this.value, newValue)) && (this.value = newValue, this.version++), this.signal;
} }), AfterRenderEffectSequence = class extends AfterRenderSequence {
  scheduler;
  lastPhase = null;
  nodes = [void 0, void 0, void 0, void 0];
  onDestroyFns = null;
  constructor(impl, effectHooks, view, scheduler, injector, snapshot = null) {
    super(impl, [void 0, void 0, void 0, void 0], view, false, injector.get(DestroyRef), snapshot), this.scheduler = scheduler;
    for (let phase of AFTER_RENDER_PHASES) {
      let effectHook = effectHooks[phase];
      if (effectHook === void 0) continue;
      let node = Object.create(AFTER_RENDER_PHASE_EFFECT_NODE);
      node.sequence = this, node.phase = phase, node.userFn = effectHook, node.dirty = true, node.signal = () => (producerAccessed(node), node.value), node.signal[SIGNAL] = node, node.registerCleanupFn = (fn) => (node.cleanup ??= /* @__PURE__ */ new Set()).add(fn), this.nodes[phase] = node, this.hooks[phase] = (value) => node.phaseFn(value);
    }
  }
  afterRun() {
    super.afterRun(), this.lastPhase = null;
  }
  destroy() {
    if (this.onDestroyFns !== null) for (let fn of this.onDestroyFns) fn();
    super.destroy();
    for (let node of this.nodes) if (node) try {
      for (let fn of node.cleanup ?? EMPTY_CLEANUP_SET) fn();
    } finally {
      consumerDestroy(node);
    }
  }
};
function afterRenderEffect(callbackOrSpec, options) {
  let injector = options?.injector ?? inject2(Injector), scheduler = injector.get(ChangeDetectionScheduler), manager = injector.get(AfterRenderManager), tracing = injector.get(TracingService, null, { optional: true });
  manager.impl ??= injector.get(AfterRenderImpl);
  let spec = callbackOrSpec;
  typeof spec == "function" && (spec = { mixedReadWrite: callbackOrSpec });
  let viewContext = injector.get(ViewContext, null, { optional: true }), sequence = new AfterRenderEffectSequence(manager.impl, [spec.earlyRead, spec.write, spec.mixedReadWrite, spec.read], viewContext?.view, scheduler, injector, tracing?.snapshot(null));
  return manager.impl.register(sequence), sequence;
}
function createComponent(component, options) {
  let componentDef = getComponentDef(component), elementInjector = options.elementInjector || getNullInjector(), componentRef = new ComponentFactory(componentDef).create(elementInjector, options.projectableNodes, options.hostElement, options.environmentInjector, options.directives, options.bindings);
  return options.onError && (componentRef.hostView._lView[ON_ERROR] = options.onError), componentRef;
}
function reflectComponentType(component) {
  let componentDef = getComponentDef(component);
  if (!componentDef) return null;
  let factory = new ComponentFactory(componentDef);
  return { get selector() {
    return factory.selector;
  }, get type() {
    return factory.componentType;
  }, get inputs() {
    return factory.inputs;
  }, get outputs() {
    return factory.outputs;
  }, get ngContentSelectors() {
    return factory.ngContentSelectors;
  }, get isStandalone() {
    return componentDef.standalone;
  }, get isSignal() {
    return componentDef.signals;
  } };
}
var _DOM = null;
function getDOM() {
  return _DOM;
}
function setRootDomAdapter(adapter) {
  _DOM ??= adapter;
}
var DomAdapter = class {
}, PlatformLocation = (() => {
  class PlatformLocation2 {
    historyGo(relativePosition) {
      throw new Error("");
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || PlatformLocation2)();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: PlatformLocation2, factory: () => inject2(BrowserPlatformLocation), providedIn: "platform" });
  }
  return PlatformLocation2;
})();
var BrowserPlatformLocation = (() => {
  class BrowserPlatformLocation2 extends PlatformLocation {
    _location;
    _history;
    _doc = inject2(DOCUMENT);
    constructor() {
      super(), this._location = window.location, this._history = window.history;
    }
    getBaseHrefFromDOM() {
      return getDOM().getBaseHref(this._doc);
    }
    onPopState(fn) {
      let window3 = getDOM().getGlobalEventTarget(this._doc, "window");
      return window3.addEventListener("popstate", fn, false), () => window3.removeEventListener("popstate", fn);
    }
    onHashChange(fn) {
      let window3 = getDOM().getGlobalEventTarget(this._doc, "window");
      return window3.addEventListener("hashchange", fn, false), () => window3.removeEventListener("hashchange", fn);
    }
    get href() {
      return this._location.href;
    }
    get protocol() {
      return this._location.protocol;
    }
    get hostname() {
      return this._location.hostname;
    }
    get port() {
      return this._location.port;
    }
    get pathname() {
      return this._location.pathname;
    }
    get search() {
      return this._location.search;
    }
    get hash() {
      return this._location.hash;
    }
    set pathname(newPath) {
      this._location.pathname = newPath;
    }
    pushState(state, title, url) {
      this._history.pushState(state, title, url);
    }
    replaceState(state, title, url) {
      this._history.replaceState(state, title, url);
    }
    forward() {
      this._history.forward();
    }
    back() {
      this._history.back();
    }
    historyGo(relativePosition = 0) {
      this._history.go(relativePosition);
    }
    getState() {
      return this._history.state;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrowserPlatformLocation2)();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: BrowserPlatformLocation2, factory: () => new BrowserPlatformLocation2(), providedIn: "platform" });
  }
  return BrowserPlatformLocation2;
})();
function joinWithSlash(start, end) {
  return start ? end ? start.endsWith("/") ? end.startsWith("/") ? start + end.slice(1) : start + end : end.startsWith("/") ? start + end : `${start}/${end}` : start : end;
}
function stripTrailingSlash(url) {
  let pathEndIdx = url.search(/#|\?|$/);
  return url[pathEndIdx - 1] === "/" ? url.slice(0, pathEndIdx - 1) + url.slice(pathEndIdx) : url;
}
function normalizeQueryParams(params) {
  return params && params[0] !== "?" ? `?${params}` : params;
}
var LocationStrategy = (() => {
  class LocationStrategy2 {
    historyGo(relativePosition) {
      throw new Error("");
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || LocationStrategy2)();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: LocationStrategy2, factory: () => inject2(PathLocationStrategy), providedIn: "root" });
  }
  return LocationStrategy2;
})(), APP_BASE_HREF = new InjectionToken(""), PathLocationStrategy = (() => {
  class PathLocationStrategy2 extends LocationStrategy {
    _platformLocation;
    _baseHref;
    _removeListenerFns = [];
    constructor(_platformLocation, href) {
      super(), this._platformLocation = _platformLocation, this._baseHref = href ?? this._platformLocation.getBaseHrefFromDOM() ?? inject2(DOCUMENT).location?.origin ?? "";
    }
    ngOnDestroy() {
      for (; this._removeListenerFns.length; ) this._removeListenerFns.pop()();
    }
    onPopState(fn) {
      this._removeListenerFns.push(this._platformLocation.onPopState(fn), this._platformLocation.onHashChange(fn));
    }
    getBaseHref() {
      return this._baseHref;
    }
    prepareExternalUrl(internal) {
      return joinWithSlash(this._baseHref, internal);
    }
    path(includeHash = false) {
      let pathname = this._platformLocation.pathname + normalizeQueryParams(this._platformLocation.search), hash = this._platformLocation.hash;
      return hash && includeHash ? `${pathname}${hash}` : pathname;
    }
    pushState(state, title, url, queryParams) {
      let externalUrl = this.prepareExternalUrl(url + normalizeQueryParams(queryParams));
      this._platformLocation.pushState(state, title, externalUrl);
    }
    replaceState(state, title, url, queryParams) {
      let externalUrl = this.prepareExternalUrl(url + normalizeQueryParams(queryParams));
      this._platformLocation.replaceState(state, title, externalUrl);
    }
    forward() {
      this._platformLocation.forward();
    }
    back() {
      this._platformLocation.back();
    }
    getState() {
      return this._platformLocation.getState();
    }
    historyGo(relativePosition = 0) {
      this._platformLocation.historyGo?.(relativePosition);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || PathLocationStrategy2)(\u0275\u0275inject(PlatformLocation), \u0275\u0275inject(APP_BASE_HREF, 8));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: PathLocationStrategy2, factory: PathLocationStrategy2.\u0275fac, providedIn: "root" });
  }
  return PathLocationStrategy2;
})();
var Location = (() => {
  class Location2 {
    _subject = new Subject();
    _basePath;
    _locationStrategy;
    _urlChangeListeners = [];
    _urlChangeSubscription = null;
    constructor(locationStrategy) {
      this._locationStrategy = locationStrategy;
      let baseHref = this._locationStrategy.getBaseHref();
      this._basePath = _stripOrigin(stripTrailingSlash(_stripIndexHtml(baseHref))), this._locationStrategy.onPopState((ev) => {
        let popStateEvent = { url: this.path(true), pop: true, state: ev.state, type: ev.type };
        ev.hasUAVisualTransition && (popStateEvent.hasUAVisualTransition = true), this._subject.next(popStateEvent);
      });
    }
    ngOnDestroy() {
      this._urlChangeSubscription?.unsubscribe(), this._urlChangeListeners = [];
    }
    path(includeHash = false) {
      return this.normalize(this._locationStrategy.path(includeHash));
    }
    getState() {
      return this._locationStrategy.getState();
    }
    isCurrentPathEqualTo(path, query = "") {
      return this.path() == this.normalize(path + normalizeQueryParams(query));
    }
    normalize(url) {
      return Location2.stripTrailingSlash(_stripBasePath(this._basePath, _stripIndexHtml(url)));
    }
    prepareExternalUrl(url) {
      return url && url[0] !== "/" && (url = "/" + url), this._locationStrategy.prepareExternalUrl(url);
    }
    go(path, query = "", state = null) {
      this._locationStrategy.pushState(state, "", path, query), this._notifyUrlChangeListeners(this.prepareExternalUrl(path + normalizeQueryParams(query)), state);
    }
    replaceState(path, query = "", state = null) {
      this._locationStrategy.replaceState(state, "", path, query), this._notifyUrlChangeListeners(this.prepareExternalUrl(path + normalizeQueryParams(query)), state);
    }
    forward() {
      this._locationStrategy.forward();
    }
    back() {
      this._locationStrategy.back();
    }
    historyGo(relativePosition = 0) {
      this._locationStrategy.historyGo?.(relativePosition);
    }
    onUrlChange(fn) {
      return this._urlChangeListeners.push(fn), this._urlChangeSubscription ??= this.subscribe((v) => {
        this._notifyUrlChangeListeners(v.url, v.state);
      }), () => {
        let fnIndex = this._urlChangeListeners.indexOf(fn);
        this._urlChangeListeners.splice(fnIndex, 1), this._urlChangeListeners.length === 0 && (this._urlChangeSubscription?.unsubscribe(), this._urlChangeSubscription = null);
      };
    }
    _notifyUrlChangeListeners(url = "", state) {
      this._urlChangeListeners.forEach((fn) => fn(url, state));
    }
    subscribe(onNext, onThrow, onReturn) {
      return this._subject.subscribe({ next: onNext, error: onThrow ?? void 0, complete: onReturn ?? void 0 });
    }
    static normalizeQueryParams = normalizeQueryParams;
    static joinWithSlash = joinWithSlash;
    static stripTrailingSlash = stripTrailingSlash;
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Location2)(\u0275\u0275inject(LocationStrategy));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: Location2, factory: () => createLocation(), providedIn: "root" });
  }
  return Location2;
})();
function createLocation() {
  return new Location(\u0275\u0275inject(LocationStrategy));
}
function _stripBasePath(basePath, url) {
  if (!basePath || !url.startsWith(basePath)) return url;
  let strippedUrl = url.substring(basePath.length);
  return strippedUrl === "" || ["/", ";", "?", "#"].includes(strippedUrl[0]) ? strippedUrl : url;
}
function _stripIndexHtml(url) {
  return url.replace(/\/index\.html$/, "");
}
function _stripOrigin(baseHref) {
  if (new RegExp("^(https?:)?//").test(baseHref)) {
    let [, pathname] = baseHref.split(/\/\/[^\/]+/);
    return pathname;
  }
  return baseHref;
}
var FormStyle = (function(FormStyle2) {
  return FormStyle2[FormStyle2.Format = 0] = "Format", FormStyle2[FormStyle2.Standalone = 1] = "Standalone", FormStyle2;
})(FormStyle || {}), TranslationWidth = (function(TranslationWidth2) {
  return TranslationWidth2[TranslationWidth2.Narrow = 0] = "Narrow", TranslationWidth2[TranslationWidth2.Abbreviated = 1] = "Abbreviated", TranslationWidth2[TranslationWidth2.Wide = 2] = "Wide", TranslationWidth2[TranslationWidth2.Short = 3] = "Short", TranslationWidth2;
})(TranslationWidth || {}), FormatWidth = (function(FormatWidth2) {
  return FormatWidth2[FormatWidth2.Short = 0] = "Short", FormatWidth2[FormatWidth2.Medium = 1] = "Medium", FormatWidth2[FormatWidth2.Long = 2] = "Long", FormatWidth2[FormatWidth2.Full = 3] = "Full", FormatWidth2;
})(FormatWidth || {}), NumberSymbol = { Decimal: 0, Group: 1, List: 2, PercentSign: 3, PlusSign: 4, MinusSign: 5, Exponential: 6, SuperscriptingExponent: 7, PerMille: 8, Infinity: 9, NaN: 10, TimeSeparator: 11, CurrencyDecimal: 12, CurrencyGroup: 13 };
function getLocaleId(locale) {
  return findLocaleData(locale)[LocaleDataIndex.LocaleId];
}
function getLocaleDayPeriods(locale, formStyle, width) {
  let data = findLocaleData(locale), amPmData = [data[LocaleDataIndex.DayPeriodsFormat], data[LocaleDataIndex.DayPeriodsStandalone]], amPm = getLastDefinedValue(amPmData, formStyle);
  return getLastDefinedValue(amPm, width);
}
function getLocaleDayNames(locale, formStyle, width) {
  let data = findLocaleData(locale), daysData = [data[LocaleDataIndex.DaysFormat], data[LocaleDataIndex.DaysStandalone]], days = getLastDefinedValue(daysData, formStyle);
  return getLastDefinedValue(days, width);
}
function getLocaleMonthNames(locale, formStyle, width) {
  let data = findLocaleData(locale), monthsData = [data[LocaleDataIndex.MonthsFormat], data[LocaleDataIndex.MonthsStandalone]], months = getLastDefinedValue(monthsData, formStyle);
  return getLastDefinedValue(months, width);
}
function getLocaleEraNames(locale, width) {
  let erasData = findLocaleData(locale)[LocaleDataIndex.Eras];
  return getLastDefinedValue(erasData, width);
}
function getLocaleDateFormat(locale, width) {
  let data = findLocaleData(locale);
  return getLastDefinedValue(data[LocaleDataIndex.DateFormat], width);
}
function getLocaleTimeFormat(locale, width) {
  let data = findLocaleData(locale);
  return getLastDefinedValue(data[LocaleDataIndex.TimeFormat], width);
}
function getLocaleDateTimeFormat(locale, width) {
  let dateTimeFormatData = findLocaleData(locale)[LocaleDataIndex.DateTimeFormat];
  return getLastDefinedValue(dateTimeFormatData, width);
}
function getLocaleNumberSymbol(locale, symbol) {
  let data = findLocaleData(locale), res = data[LocaleDataIndex.NumberSymbols][symbol];
  if (typeof res > "u") {
    if (symbol === NumberSymbol.CurrencyDecimal) return data[LocaleDataIndex.NumberSymbols][NumberSymbol.Decimal];
    if (symbol === NumberSymbol.CurrencyGroup) return data[LocaleDataIndex.NumberSymbols][NumberSymbol.Group];
  }
  return res;
}
function checkFullData(data) {
  if (!data[LocaleDataIndex.ExtraData]) throw new RuntimeError(2303, false);
}
function getLocaleExtraDayPeriodRules(locale) {
  let data = findLocaleData(locale);
  return checkFullData(data), (data[LocaleDataIndex.ExtraData][2] || []).map((rule) => typeof rule == "string" ? extractTime(rule) : [extractTime(rule[0]), extractTime(rule[1])]);
}
function getLocaleExtraDayPeriods(locale, formStyle, width) {
  let data = findLocaleData(locale);
  checkFullData(data);
  let dayPeriodsData = [data[LocaleDataIndex.ExtraData][0], data[LocaleDataIndex.ExtraData][1]], dayPeriods = getLastDefinedValue(dayPeriodsData, formStyle) || [];
  return getLastDefinedValue(dayPeriods, width) || [];
}
function getLastDefinedValue(data, index) {
  for (let i = index; i > -1; i--) if (typeof data[i] < "u") return data[i];
  throw new RuntimeError(2304, false);
}
function extractTime(time) {
  let [h, m] = time.split(":");
  return { hours: +h, minutes: +m };
}
var ISO8601_DATE_REGEX = /^(\d{4,})-?(\d\d)-?(\d\d)(?:T(\d\d)(?::?(\d\d)(?::?(\d\d)(?:\.(\d+))?)?)?(Z|([+-])(\d\d):?(\d\d))?)?$/, NAMED_FORMATS = /* @__PURE__ */ Object.create(null), DATE_FORMATS_SPLIT = /((?:[^BEGHLMOSWYZabcdhmswyz']+)|(?:'(?:[^']|'')*')|(?:G{1,5}|y{1,4}|Y{1,4}|M{1,5}|L{1,5}|w{1,2}|W{1}|d{1,2}|E{1,6}|c{1,6}|a{1,5}|b{1,5}|B{1,5}|h{1,2}|H{1,2}|m{1,2}|s{1,2}|S{1,3}|z{1,4}|Z{1,5}|O{1,4}))([\s\S]*)/, MAX_DATE_FORMAT_LENGTH = 256;
function formatDate(value, format, locale, timezone) {
  let date = toDate(value);
  assertValidDateFormatLength(format), format = getNamedFormat(locale, format) || format;
  let parts = [], match2;
  for (; format; ) if (match2 = DATE_FORMATS_SPLIT.exec(format), match2) {
    parts = parts.concat(match2.slice(1));
    let part = parts.pop();
    if (!part) break;
    format = part;
  } else {
    parts.push(format);
    break;
  }
  let dateTimezoneOffset = date.getTimezoneOffset();
  timezone && (dateTimezoneOffset = timezoneToOffset(timezone, dateTimezoneOffset), date = convertTimezoneToLocal(date, timezone));
  let text = "";
  return parts.forEach((value2) => {
    let dateFormatter = getDateFormatter(value2);
    text += dateFormatter ? dateFormatter(date, locale, dateTimezoneOffset) : value2 === "''" ? "'" : value2.replace(/(^'|'$)/g, "").replace(/''/g, "'");
  }), text;
}
function assertValidDateFormatLength(format) {
  if (format.length > MAX_DATE_FORMAT_LENGTH) throw new RuntimeError(2300, false);
}
function createDate(year, month, date) {
  let newDate = /* @__PURE__ */ new Date(0);
  return newDate.setFullYear(year, month, date), newDate.setHours(0, 0, 0), newDate;
}
function getNamedFormat(locale, format) {
  let localeId = getLocaleId(locale);
  if (NAMED_FORMATS[localeId] ??= /* @__PURE__ */ Object.create(null), NAMED_FORMATS[localeId][format]) return NAMED_FORMATS[localeId][format];
  let formatValue = "";
  switch (format) {
    case "shortDate":
      formatValue = getLocaleDateFormat(locale, FormatWidth.Short);
      break;
    case "mediumDate":
      formatValue = getLocaleDateFormat(locale, FormatWidth.Medium);
      break;
    case "longDate":
      formatValue = getLocaleDateFormat(locale, FormatWidth.Long);
      break;
    case "fullDate":
      formatValue = getLocaleDateFormat(locale, FormatWidth.Full);
      break;
    case "shortTime":
      formatValue = getLocaleTimeFormat(locale, FormatWidth.Short);
      break;
    case "mediumTime":
      formatValue = getLocaleTimeFormat(locale, FormatWidth.Medium);
      break;
    case "longTime":
      formatValue = getLocaleTimeFormat(locale, FormatWidth.Long);
      break;
    case "fullTime":
      formatValue = getLocaleTimeFormat(locale, FormatWidth.Full);
      break;
    case "short":
      let shortTime = getNamedFormat(locale, "shortTime"), shortDate = getNamedFormat(locale, "shortDate");
      formatValue = formatDateTime(getLocaleDateTimeFormat(locale, FormatWidth.Short), [shortTime, shortDate]);
      break;
    case "medium":
      let mediumTime = getNamedFormat(locale, "mediumTime"), mediumDate = getNamedFormat(locale, "mediumDate");
      formatValue = formatDateTime(getLocaleDateTimeFormat(locale, FormatWidth.Medium), [mediumTime, mediumDate]);
      break;
    case "long":
      let longTime = getNamedFormat(locale, "longTime"), longDate = getNamedFormat(locale, "longDate");
      formatValue = formatDateTime(getLocaleDateTimeFormat(locale, FormatWidth.Long), [longTime, longDate]);
      break;
    case "full":
      let fullTime = getNamedFormat(locale, "fullTime"), fullDate = getNamedFormat(locale, "fullDate");
      formatValue = formatDateTime(getLocaleDateTimeFormat(locale, FormatWidth.Full), [fullTime, fullDate]);
      break;
  }
  return formatValue && (NAMED_FORMATS[localeId][format] = formatValue), formatValue;
}
function formatDateTime(str, opt_values) {
  return opt_values && (str = str.replace(/\{([^}]+)}/g, function(match2, key) {
    return Object.hasOwn(opt_values, key) ? opt_values[key] : match2;
  })), str;
}
function padNumber(num, digits, minusSign = "-", trim, negWrap) {
  let neg = "";
  (num < 0 || negWrap && num <= 0) && (negWrap ? num = -num + 1 : (num = -num, neg = minusSign));
  let strNum = String(num);
  for (; strNum.length < digits; ) strNum = "0" + strNum;
  return trim && (strNum = strNum.slice(strNum.length - digits)), neg + strNum;
}
function formatFractionalSeconds(milliseconds, digits) {
  return padNumber(milliseconds, 3).substring(0, digits);
}
function dateGetter(name, size, offset = 0, trim = false, negWrap = false) {
  return function(date, locale) {
    let part = getDatePart(name, date);
    if ((offset > 0 || part > -offset) && (part += offset), name === 3) part === 0 && offset === -12 && (part = 12);
    else if (name === 6) return formatFractionalSeconds(part, size);
    let localeMinus = getLocaleNumberSymbol(locale, NumberSymbol.MinusSign);
    return padNumber(part, size, localeMinus, trim, negWrap);
  };
}
function getDatePart(part, date) {
  switch (part) {
    case 0:
      return date.getFullYear();
    case 1:
      return date.getMonth();
    case 2:
      return date.getDate();
    case 3:
      return date.getHours();
    case 4:
      return date.getMinutes();
    case 5:
      return date.getSeconds();
    case 6:
      return date.getMilliseconds();
    case 7:
      return date.getDay();
    default:
      throw new RuntimeError(2301, false);
  }
}
function dateStrGetter(name, width, form = FormStyle.Format, extended = false) {
  return function(date, locale) {
    return getDateTranslation(date, locale, name, width, form, extended);
  };
}
function getDateTranslation(date, locale, name, width, form, extended) {
  switch (name) {
    case 2:
      return getLocaleMonthNames(locale, form, width)[date.getMonth()];
    case 1:
      return getLocaleDayNames(locale, form, width)[date.getDay()];
    case 0:
      let currentHours = date.getHours(), currentMinutes = date.getMinutes();
      if (extended) {
        let rules = getLocaleExtraDayPeriodRules(locale), dayPeriods = getLocaleExtraDayPeriods(locale, form, width), index = rules.findIndex((rule) => {
          if (Array.isArray(rule)) {
            let [from2, to] = rule, afterFrom = currentHours >= from2.hours && currentMinutes >= from2.minutes, beforeTo = currentHours < to.hours || currentHours === to.hours && currentMinutes < to.minutes;
            if (from2.hours < to.hours) {
              if (afterFrom && beforeTo) return true;
            } else if (afterFrom || beforeTo) return true;
          } else if (rule.hours === currentHours && rule.minutes === currentMinutes) return true;
          return false;
        });
        if (index !== -1) return dayPeriods[index];
      }
      return getLocaleDayPeriods(locale, form, width)[currentHours < 12 ? 0 : 1];
    case 3:
      return getLocaleEraNames(locale, width)[date.getFullYear() <= 0 ? 0 : 1];
    default:
      let unexpected = name;
      throw new RuntimeError(2302, false);
  }
}
function timeZoneGetter(width) {
  return function(date, locale, offset) {
    let zone = -1 * offset, minusSign = getLocaleNumberSymbol(locale, NumberSymbol.MinusSign), hours = zone > 0 ? Math.floor(zone / 60) : Math.ceil(zone / 60);
    switch (width) {
      case 0:
        return (zone >= 0 ? "+" : "") + padNumber(hours, 2, minusSign) + padNumber(Math.abs(zone % 60), 2, minusSign);
      case 1:
        return "GMT" + (zone >= 0 ? "+" : "") + padNumber(hours, 1, minusSign);
      case 2:
        return "GMT" + (zone >= 0 ? "+" : "") + padNumber(hours, 2, minusSign) + ":" + padNumber(Math.abs(zone % 60), 2, minusSign);
      case 3:
        return offset === 0 ? "Z" : (zone >= 0 ? "+" : "") + padNumber(hours, 2, minusSign) + ":" + padNumber(Math.abs(zone % 60), 2, minusSign);
      default:
        throw new RuntimeError(2310, false);
    }
  };
}
var JANUARY = 0, THURSDAY = 4;
function getFirstThursdayOfYear(year) {
  let firstDayOfYear = createDate(year, JANUARY, 1).getDay();
  return createDate(year, 0, 1 + (firstDayOfYear <= THURSDAY ? THURSDAY : THURSDAY + 7) - firstDayOfYear);
}
function getThursdayThisIsoWeek(datetime) {
  let currentDay = datetime.getDay(), deltaToThursday = currentDay === 0 ? -3 : THURSDAY - currentDay;
  return createDate(datetime.getFullYear(), datetime.getMonth(), datetime.getDate() + deltaToThursday);
}
function weekGetter(size, monthBased = false) {
  return function(date, locale) {
    let result;
    if (monthBased) {
      let nbDaysBefore1stDayOfMonth = new Date(date.getFullYear(), date.getMonth(), 1).getDay() - 1, today = date.getDate();
      result = 1 + Math.floor((today + nbDaysBefore1stDayOfMonth) / 7);
    } else {
      let thisThurs = getThursdayThisIsoWeek(date), firstThurs = getFirstThursdayOfYear(thisThurs.getFullYear()), diff = thisThurs.getTime() - firstThurs.getTime();
      result = 1 + Math.round(diff / 6048e5);
    }
    return padNumber(result, size, getLocaleNumberSymbol(locale, NumberSymbol.MinusSign));
  };
}
function weekNumberingYearGetter(size, trim = false) {
  return function(date, locale) {
    let weekNumberingYear = getThursdayThisIsoWeek(date).getFullYear();
    return padNumber(weekNumberingYear, size, getLocaleNumberSymbol(locale, NumberSymbol.MinusSign), trim);
  };
}
var DATE_FORMATS = /* @__PURE__ */ Object.create(null);
function getDateFormatter(format) {
  if (DATE_FORMATS[format]) return DATE_FORMATS[format];
  let formatter;
  switch (format) {
    case "G":
    case "GG":
    case "GGG":
      formatter = dateStrGetter(3, TranslationWidth.Abbreviated);
      break;
    case "GGGG":
      formatter = dateStrGetter(3, TranslationWidth.Wide);
      break;
    case "GGGGG":
      formatter = dateStrGetter(3, TranslationWidth.Narrow);
      break;
    case "y":
      formatter = dateGetter(0, 1, 0, false, true);
      break;
    case "yy":
      formatter = dateGetter(0, 2, 0, true, true);
      break;
    case "yyy":
      formatter = dateGetter(0, 3, 0, false, true);
      break;
    case "yyyy":
      formatter = dateGetter(0, 4, 0, false, true);
      break;
    case "Y":
      formatter = weekNumberingYearGetter(1);
      break;
    case "YY":
      formatter = weekNumberingYearGetter(2, true);
      break;
    case "YYY":
      formatter = weekNumberingYearGetter(3);
      break;
    case "YYYY":
      formatter = weekNumberingYearGetter(4);
      break;
    case "M":
    case "L":
      formatter = dateGetter(1, 1, 1);
      break;
    case "MM":
    case "LL":
      formatter = dateGetter(1, 2, 1);
      break;
    case "MMM":
      formatter = dateStrGetter(2, TranslationWidth.Abbreviated);
      break;
    case "MMMM":
      formatter = dateStrGetter(2, TranslationWidth.Wide);
      break;
    case "MMMMM":
      formatter = dateStrGetter(2, TranslationWidth.Narrow);
      break;
    case "LLL":
      formatter = dateStrGetter(2, TranslationWidth.Abbreviated, FormStyle.Standalone);
      break;
    case "LLLL":
      formatter = dateStrGetter(2, TranslationWidth.Wide, FormStyle.Standalone);
      break;
    case "LLLLL":
      formatter = dateStrGetter(2, TranslationWidth.Narrow, FormStyle.Standalone);
      break;
    case "w":
      formatter = weekGetter(1);
      break;
    case "ww":
      formatter = weekGetter(2);
      break;
    case "W":
      formatter = weekGetter(1, true);
      break;
    case "d":
      formatter = dateGetter(2, 1);
      break;
    case "dd":
      formatter = dateGetter(2, 2);
      break;
    case "c":
    case "cc":
      formatter = dateGetter(7, 1);
      break;
    case "ccc":
      formatter = dateStrGetter(1, TranslationWidth.Abbreviated, FormStyle.Standalone);
      break;
    case "cccc":
      formatter = dateStrGetter(1, TranslationWidth.Wide, FormStyle.Standalone);
      break;
    case "ccccc":
      formatter = dateStrGetter(1, TranslationWidth.Narrow, FormStyle.Standalone);
      break;
    case "cccccc":
      formatter = dateStrGetter(1, TranslationWidth.Short, FormStyle.Standalone);
      break;
    case "E":
    case "EE":
    case "EEE":
      formatter = dateStrGetter(1, TranslationWidth.Abbreviated);
      break;
    case "EEEE":
      formatter = dateStrGetter(1, TranslationWidth.Wide);
      break;
    case "EEEEE":
      formatter = dateStrGetter(1, TranslationWidth.Narrow);
      break;
    case "EEEEEE":
      formatter = dateStrGetter(1, TranslationWidth.Short);
      break;
    case "a":
    case "aa":
    case "aaa":
      formatter = dateStrGetter(0, TranslationWidth.Abbreviated);
      break;
    case "aaaa":
      formatter = dateStrGetter(0, TranslationWidth.Wide);
      break;
    case "aaaaa":
      formatter = dateStrGetter(0, TranslationWidth.Narrow);
      break;
    case "b":
    case "bb":
    case "bbb":
      formatter = dateStrGetter(0, TranslationWidth.Abbreviated, FormStyle.Standalone, true);
      break;
    case "bbbb":
      formatter = dateStrGetter(0, TranslationWidth.Wide, FormStyle.Standalone, true);
      break;
    case "bbbbb":
      formatter = dateStrGetter(0, TranslationWidth.Narrow, FormStyle.Standalone, true);
      break;
    case "B":
    case "BB":
    case "BBB":
      formatter = dateStrGetter(0, TranslationWidth.Abbreviated, FormStyle.Format, true);
      break;
    case "BBBB":
      formatter = dateStrGetter(0, TranslationWidth.Wide, FormStyle.Format, true);
      break;
    case "BBBBB":
      formatter = dateStrGetter(0, TranslationWidth.Narrow, FormStyle.Format, true);
      break;
    case "h":
      formatter = dateGetter(3, 1, -12);
      break;
    case "hh":
      formatter = dateGetter(3, 2, -12);
      break;
    case "H":
      formatter = dateGetter(3, 1);
      break;
    case "HH":
      formatter = dateGetter(3, 2);
      break;
    case "m":
      formatter = dateGetter(4, 1);
      break;
    case "mm":
      formatter = dateGetter(4, 2);
      break;
    case "s":
      formatter = dateGetter(5, 1);
      break;
    case "ss":
      formatter = dateGetter(5, 2);
      break;
    case "S":
      formatter = dateGetter(6, 1);
      break;
    case "SS":
      formatter = dateGetter(6, 2);
      break;
    case "SSS":
      formatter = dateGetter(6, 3);
      break;
    case "Z":
    case "ZZ":
    case "ZZZ":
      formatter = timeZoneGetter(0);
      break;
    case "ZZZZZ":
      formatter = timeZoneGetter(3);
      break;
    case "O":
    case "OO":
    case "OOO":
    case "z":
    case "zz":
    case "zzz":
      formatter = timeZoneGetter(1);
      break;
    case "OOOO":
    case "ZZZZ":
    case "zzzz":
      formatter = timeZoneGetter(2);
      break;
    default:
      return null;
  }
  return DATE_FORMATS[format] = formatter, formatter;
}
function timezoneToOffset(timezone, fallback) {
  timezone = timezone.replace(/:/g, "");
  let requestedTimezoneOffset = Date.parse("Jan 01, 1970 00:00:00 " + timezone) / 6e4;
  return isNaN(requestedTimezoneOffset) ? fallback : requestedTimezoneOffset;
}
function addDateMinutes(date, minutes) {
  return date = new Date(date.getTime()), date.setMinutes(date.getMinutes() + minutes), date;
}
function convertTimezoneToLocal(date, timezone, reverse) {
  let dateTimezoneOffset = date.getTimezoneOffset(), timezoneOffset = timezoneToOffset(timezone, dateTimezoneOffset);
  return addDateMinutes(date, -1 * (timezoneOffset - dateTimezoneOffset));
}
function toDate(value) {
  if (isDate(value)) return value;
  if (typeof value == "number" && !isNaN(value)) return new Date(value);
  if (typeof value == "string") {
    if (value = value.trim(), /^(\d{4}(-\d{1,2}(-\d{1,2})?)?)$/.test(value)) {
      let [y, m = 1, d = 1] = value.split("-").map((val) => +val);
      return createDate(y, m - 1, d);
    }
    let parsedNb = parseFloat(value);
    if (!isNaN(value - parsedNb)) return new Date(parsedNb);
    let match2;
    if (match2 = value.match(ISO8601_DATE_REGEX)) return isoStringToDate(match2);
  }
  let date = new Date(value);
  if (!isDate(date)) throw new RuntimeError(2311, false);
  return date;
}
function isoStringToDate(match2) {
  let date = /* @__PURE__ */ new Date(0), tzHour = 0, tzMin = 0, dateSetter = match2[8] ? date.setUTCFullYear : date.setFullYear, timeSetter = match2[8] ? date.setUTCHours : date.setHours;
  match2[9] && (tzHour = Number(match2[9] + match2[10]), tzMin = Number(match2[9] + match2[11])), dateSetter.call(date, Number(match2[1]), Number(match2[2]) - 1, Number(match2[3]));
  let h = Number(match2[4] || 0) - tzHour, m = Number(match2[5] || 0) - tzMin, s = Number(match2[6] || 0), ms = Math.floor(parseFloat("0." + (match2[7] || 0)) * 1e3);
  return timeSetter.call(date, h, m, s, ms), date;
}
function isDate(value) {
  return value instanceof Date && !isNaN(value.valueOf());
}
function invalidPipeArgumentError(type, value) {
  return new RuntimeError(2100, false);
}
var DEFAULT_DATE_FORMAT = "mediumDate", DATE_PIPE_DEFAULT_TIMEZONE = new InjectionToken(""), DATE_PIPE_DEFAULT_OPTIONS = new InjectionToken(""), DatePipe = (() => {
  class DatePipe2 {
    locale;
    defaultTimezone;
    defaultOptions;
    constructor(locale, defaultTimezone, defaultOptions3) {
      this.locale = locale, this.defaultTimezone = defaultTimezone, this.defaultOptions = defaultOptions3;
    }
    transform(value, format, timezone, locale) {
      if (value == null || value === "" || value !== value) return null;
      try {
        let _format = format ?? this.defaultOptions?.dateFormat ?? DEFAULT_DATE_FORMAT, _timezone = timezone ?? this.defaultOptions?.timezone ?? this.defaultTimezone ?? void 0;
        return formatDate(value, _format, locale || this.locale, _timezone);
      } catch (error) {
        throw invalidPipeArgumentError(DatePipe2, error.message);
      }
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || DatePipe2)(\u0275\u0275directiveInject(LOCALE_ID, 16), \u0275\u0275directiveInject(DATE_PIPE_DEFAULT_TIMEZONE, 24), \u0275\u0275directiveInject(DATE_PIPE_DEFAULT_OPTIONS, 24));
    };
    static \u0275pipe = \u0275\u0275definePipe({ name: "date", type: DatePipe2, pure: true });
  }
  return DatePipe2;
})();
function parseCookieValue(cookieStr, name) {
  name = encodeURIComponent(name);
  for (let cookie of cookieStr.split(";")) {
    let eqIndex = cookie.indexOf("="), [cookieName, cookieValue] = eqIndex == -1 ? [cookie, ""] : [cookie.slice(0, eqIndex), cookie.slice(eqIndex + 1)];
    if (cookieName.trim() !== name) continue;
    let value = cookieValue;
    try {
      value = decodeURIComponent(cookieValue);
    } catch {
    }
    return value.length > 1 && value[0] === '"' && value[value.length - 1] === '"' && (value = value.slice(1, -1)), value;
  }
  return null;
}
var PLATFORM_BROWSER_ID = "browser", PLATFORM_SERVER_ID = "server";
function isPlatformBrowser(platformId) {
  return platformId === PLATFORM_BROWSER_ID;
}
function isPlatformServer(platformId) {
  return platformId === PLATFORM_SERVER_ID;
}
var EventManagerPlugin = class {
  _doc;
  constructor(_doc) {
    this._doc = _doc;
  }
  manager;
}, DomEventsPlugin = (() => {
  class DomEventsPlugin2 extends EventManagerPlugin {
    constructor(doc) {
      super(doc);
    }
    supports(eventName) {
      return true;
    }
    addEventListener(element, eventName, handler, options) {
      return element.addEventListener(eventName, handler, options), () => this.removeEventListener(element, eventName, handler, options);
    }
    removeEventListener(target, eventName, callback, options) {
      return target.removeEventListener(eventName, callback, options);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || DomEventsPlugin2)(\u0275\u0275inject(DOCUMENT));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: DomEventsPlugin2, factory: DomEventsPlugin2.\u0275fac });
  }
  return DomEventsPlugin2;
})(), EVENT_MANAGER_PLUGINS = new InjectionToken(""), EventManager = (() => {
  class EventManager2 {
    _zone;
    _plugins;
    _eventNameToPlugin = /* @__PURE__ */ new Map();
    constructor(plugins, _zone) {
      this._zone = _zone, plugins.forEach((plugin) => {
        plugin.manager = this;
      });
      let otherPlugins = plugins.filter((p) => !(p instanceof DomEventsPlugin));
      this._plugins = otherPlugins.slice().reverse();
      let domEventPlugin = plugins.find((p) => p instanceof DomEventsPlugin);
      domEventPlugin && this._plugins.push(domEventPlugin);
    }
    addEventListener(element, eventName, handler, options) {
      return this._findPluginFor(eventName).addEventListener(element, eventName, handler, options);
    }
    getZone() {
      return this._zone;
    }
    _findPluginFor(eventName) {
      let plugin = this._eventNameToPlugin.get(eventName);
      if (plugin) return plugin;
      if (plugin = this._plugins.find((plugin2) => plugin2.supports(eventName)), !plugin) throw new RuntimeError(-5101, false);
      return this._eventNameToPlugin.set(eventName, plugin), plugin;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || EventManager2)(\u0275\u0275inject(EVENT_MANAGER_PLUGINS), \u0275\u0275inject(NgZone));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: EventManager2, factory: EventManager2.\u0275fac });
  }
  return EventManager2;
})(), APP_ID_ATTRIBUTE_NAME = "ng-app-id";
function removeElements(elements) {
  for (let element of elements) element.remove();
}
function createStyleElement(style, doc) {
  let styleElement = doc.createElement("style");
  return styleElement.textContent = style, styleElement;
}
function addServerStyles(doc, appId, inline, external) {
  let elements = doc.head?.querySelectorAll(`style[${APP_ID_ATTRIBUTE_NAME}="${appId}"],link[${APP_ID_ATTRIBUTE_NAME}="${appId}"]`);
  if (!elements || elements.length === 0) return false;
  for (let styleElement of elements) styleElement.removeAttribute(APP_ID_ATTRIBUTE_NAME), styleElement instanceof HTMLLinkElement ? external.set(styleElement.href.slice(styleElement.href.lastIndexOf("/") + 1), { usage: 0, elements: [styleElement] }) : styleElement.textContent && inline.set(styleElement.textContent, { usage: 0, elements: [styleElement] });
  return true;
}
function createLinkElement(url, doc) {
  let linkElement = doc.createElement("link");
  return linkElement.setAttribute("rel", "stylesheet"), linkElement.setAttribute("href", url), linkElement;
}
var SharedStylesHost = (() => {
  class SharedStylesHost2 {
    doc;
    appId;
    nonce;
    inline = /* @__PURE__ */ new Map();
    external = /* @__PURE__ */ new Map();
    hosts = /* @__PURE__ */ new Set();
    constructor(doc, appId, nonce, platformId = {}) {
      this.doc = doc, this.appId = appId, this.nonce = nonce, addServerStyles(doc, appId, this.inline, this.external) && this.hosts.add(doc.head);
    }
    addStyles(styles, urls) {
      for (let value of styles) this.addUsage(value, this.inline, createStyleElement);
      urls?.forEach((value) => this.addUsage(value, this.external, createLinkElement));
    }
    removeStyles(styles, urls) {
      for (let value of styles) this.removeUsage(value, this.inline);
      urls?.forEach((value) => this.removeUsage(value, this.external));
    }
    addUsage(value, usages, creator) {
      let record = usages.get(value);
      record ? record.usage++ : usages.set(value, { usage: 1, elements: [...this.hosts].map((host) => this.addElement(host, creator(value, this.doc))) });
    }
    removeUsage(value, usages) {
      let record = usages.get(value);
      record && (record.usage--, record.usage <= 0 && (removeElements(record.elements), usages.delete(value)));
    }
    ngOnDestroy() {
      for (let [, { elements }] of [...this.inline, ...this.external]) removeElements(elements);
      this.hosts.clear();
    }
    addHost(hostNode) {
      if (!this.hosts.has(hostNode)) {
        this.hosts.add(hostNode);
        for (let [style, { elements }] of this.inline) elements.push(this.addElement(hostNode, createStyleElement(style, this.doc)));
        for (let [url, { elements }] of this.external) elements.push(this.addElement(hostNode, createLinkElement(url, this.doc)));
      }
    }
    removeHost(hostNode) {
      this.hosts.delete(hostNode);
      for (let record of [...this.inline.values(), ...this.external.values()]) {
        let remaining = [];
        for (let element of record.elements) element.parentNode === hostNode ? element.remove() : remaining.push(element);
        record.elements = remaining;
      }
    }
    addElement(host, element) {
      return this.nonce && element.setAttribute("nonce", this.nonce), host.appendChild(element);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || SharedStylesHost2)(\u0275\u0275inject(DOCUMENT), \u0275\u0275inject(APP_ID), \u0275\u0275inject(CSP_NONCE, 8), \u0275\u0275inject(PLATFORM_ID));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: SharedStylesHost2, factory: SharedStylesHost2.\u0275fac });
  }
  return SharedStylesHost2;
})(), NAMESPACE_URIS = { svg: "http://www.w3.org/2000/svg", xhtml: "http://www.w3.org/1999/xhtml", xlink: "http://www.w3.org/1999/xlink", xml: "http://www.w3.org/XML/1998/namespace", xmlns: "http://www.w3.org/2000/xmlns/", math: "http://www.w3.org/1998/Math/MathML" }, COMPONENT_REGEX = /%COMP%/g;
var COMPONENT_VARIABLE = "%COMP%", HOST_ATTR = `_nghost-${COMPONENT_VARIABLE}`, CONTENT_ATTR = `_ngcontent-${COMPONENT_VARIABLE}`, REMOVE_STYLES_ON_COMPONENT_DESTROY_DEFAULT = true, REMOVE_STYLES_ON_COMPONENT_DESTROY = new InjectionToken("", { factory: () => REMOVE_STYLES_ON_COMPONENT_DESTROY_DEFAULT }), CSS_VAR_NAMESPACE = new InjectionToken("");
function shimContentAttribute(componentShortId) {
  return CONTENT_ATTR.replace(COMPONENT_REGEX, componentShortId);
}
function shimHostAttribute(componentShortId) {
  return HOST_ATTR.replace(COMPONENT_REGEX, componentShortId);
}
function shimStylesContent(compId, styles) {
  return styles.map((s) => s.replace(COMPONENT_REGEX, compId));
}
var DomRendererFactory2 = (() => {
  class DomRendererFactory22 {
    eventManager;
    sharedStylesHost;
    appId;
    removeStylesOnCompDestroy;
    doc;
    ngZone;
    nonce;
    tracingService;
    rendererByCompId = /* @__PURE__ */ new Map();
    defaultRenderer;
    cssVarNamespace;
    constructor(eventManager, sharedStylesHost, appId, removeStylesOnCompDestroy, doc, ngZone, nonce = null, tracingService = null, cssVarNamespace = null) {
      this.eventManager = eventManager, this.sharedStylesHost = sharedStylesHost, this.appId = appId, this.removeStylesOnCompDestroy = removeStylesOnCompDestroy, this.doc = doc, this.ngZone = ngZone, this.nonce = nonce, this.tracingService = tracingService, this.cssVarNamespace = cssVarNamespace ?? "", this.defaultRenderer = new DefaultDomRenderer2(eventManager, doc, ngZone, this.tracingService, this.cssVarNamespace);
    }
    createRenderer(element, type) {
      if (!element || !type) return this.defaultRenderer;
      let renderer = this.getOrCreateRenderer(element, type);
      return renderer instanceof EmulatedEncapsulationDomRenderer2 ? renderer.applyToHost(element) : renderer instanceof NoneEncapsulationDomRenderer && renderer.applyStyles(), renderer;
    }
    getOrCreateRenderer(element, type) {
      let rendererByCompId = this.rendererByCompId, renderer = rendererByCompId.get(type.id);
      if (!renderer) {
        let doc = this.doc, ngZone = this.ngZone, eventManager = this.eventManager, sharedStylesHost = this.sharedStylesHost, removeStylesOnCompDestroy = this.removeStylesOnCompDestroy, tracingService = this.tracingService;
        switch (type.encapsulation) {
          case ViewEncapsulation.Emulated:
            renderer = new EmulatedEncapsulationDomRenderer2(eventManager, sharedStylesHost, type, this.appId, removeStylesOnCompDestroy, doc, ngZone, tracingService, this.cssVarNamespace);
            break;
          case ViewEncapsulation.ShadowDom:
            return new ShadowDomRenderer(eventManager, element, type, doc, ngZone, this.nonce, tracingService, this.cssVarNamespace, sharedStylesHost);
          case ViewEncapsulation.ExperimentalIsolatedShadowDom:
            return new ShadowDomRenderer(eventManager, element, type, doc, ngZone, this.nonce, tracingService, this.cssVarNamespace);
          default:
            renderer = new NoneEncapsulationDomRenderer(eventManager, sharedStylesHost, type, removeStylesOnCompDestroy, doc, ngZone, tracingService, this.cssVarNamespace);
            break;
        }
        rendererByCompId.set(type.id, renderer);
      }
      return renderer;
    }
    ngOnDestroy() {
      this.rendererByCompId.clear();
    }
    componentReplaced(componentId) {
      this.rendererByCompId.delete(componentId);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || DomRendererFactory22)(\u0275\u0275inject(EventManager), \u0275\u0275inject(SHARED_STYLES_HOST), \u0275\u0275inject(APP_ID), \u0275\u0275inject(REMOVE_STYLES_ON_COMPONENT_DESTROY), \u0275\u0275inject(DOCUMENT), \u0275\u0275inject(NgZone), \u0275\u0275inject(CSP_NONCE), \u0275\u0275inject(TracingService, 8), \u0275\u0275inject(CSS_VAR_NAMESPACE, 8));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: DomRendererFactory22, factory: DomRendererFactory22.\u0275fac });
  }
  return DomRendererFactory22;
})(), DefaultDomRenderer2 = class {
  eventManager;
  doc;
  ngZone;
  tracingService;
  cssVarNamespace;
  data = /* @__PURE__ */ Object.create(null);
  throwOnSyntheticProps = true;
  constructor(eventManager, doc, ngZone, tracingService, cssVarNamespace = "") {
    this.eventManager = eventManager, this.doc = doc, this.ngZone = ngZone, this.tracingService = tracingService, this.cssVarNamespace = cssVarNamespace;
  }
  destroy() {
  }
  destroyNode = null;
  createElement(name, namespace) {
    return namespace ? this.doc.createElementNS(NAMESPACE_URIS[namespace] || namespace, name) : this.doc.createElement(name);
  }
  createComment(value) {
    return this.doc.createComment(value);
  }
  createText(value) {
    return this.doc.createTextNode(value);
  }
  appendChild(parent, newChild) {
    (isTemplateNode(parent) ? parent.content : parent).appendChild(newChild);
  }
  insertBefore(parent, newChild, refChild) {
    if (parent) {
      let targetParent = isTemplateNode(parent) ? parent.content : parent;
      if (refChild != null && refChild.parentNode !== targetParent) throw new RuntimeError(-5106, false);
      targetParent.insertBefore(newChild, refChild);
    }
  }
  removeChild(_parent, oldChild) {
    oldChild.remove();
  }
  selectRootElement(selectorOrNode, preserveContent) {
    let el = typeof selectorOrNode == "string" ? this.doc.querySelector(selectorOrNode) : selectorOrNode;
    if (!el) throw new RuntimeError(-5104, false);
    return preserveContent || (el.textContent = ""), el;
  }
  parentNode(node) {
    return node.parentNode;
  }
  nextSibling(node) {
    return node.nextSibling;
  }
  setAttribute(el, name, value, namespace) {
    if (namespace) {
      name = namespace + ":" + name;
      let namespaceUri = NAMESPACE_URIS[namespace];
      namespaceUri ? el.setAttributeNS(namespaceUri, name, value) : el.setAttribute(name, value);
    } else el.setAttribute(name, value);
  }
  removeAttribute(el, name, namespace) {
    if (namespace) {
      let namespaceUri = NAMESPACE_URIS[namespace];
      namespaceUri ? el.removeAttributeNS(namespaceUri, name) : el.removeAttribute(`${namespace}:${name}`);
    } else el.removeAttribute(name);
  }
  addClass(el, name) {
    el.classList.add(name);
  }
  removeClass(el, name) {
    el.classList.remove(name);
  }
  setStyle(el, style, value, flags) {
    let isVariable = style.startsWith("--");
    isVariable && (style = style.replace("%NS%", this.cssVarNamespace)), isVariable || flags & (RendererStyleFlags2.DashCase | RendererStyleFlags2.Important) ? el.style.setProperty(style, value, flags & RendererStyleFlags2.Important ? "important" : "") : el.style[style] = value;
  }
  removeStyle(el, style, flags) {
    let isVariable = style.startsWith("--");
    isVariable && (style = style.replace("%NS%", this.cssVarNamespace)), isVariable || flags & RendererStyleFlags2.DashCase ? el.style.removeProperty(style) : el.style[style] = "";
  }
  setProperty(el, name, value) {
    el != null && (el[name] = value);
  }
  setValue(node, value) {
    node.nodeValue = value;
  }
  listen(target, event, callback, options) {
    if (typeof target == "string" && (target = getDOM().getGlobalEventTarget(this.doc, target), !target)) throw new RuntimeError(-5102, false);
    let wrappedCallback = this.decoratePreventDefault(callback);
    return this.tracingService?.wrapEventListener && (wrappedCallback = this.tracingService.wrapEventListener(target, event, wrappedCallback)), this.eventManager.addEventListener(target, event, wrappedCallback, options);
  }
  decoratePreventDefault(eventHandler) {
    return (event) => {
      if (event === "__ngUnwrap__") return eventHandler;
      eventHandler(event) === false && event.preventDefault();
    };
  }
};
function isTemplateNode(node) {
  return node.tagName === "TEMPLATE" && node.content !== void 0;
}
var ShadowDomRenderer = class extends DefaultDomRenderer2 {
  hostEl;
  sharedStylesHost;
  shadowRoot;
  constructor(eventManager, hostEl, component, doc, ngZone, nonce, tracingService, cssVarNamespace, sharedStylesHost) {
    super(eventManager, doc, ngZone, tracingService, cssVarNamespace), this.hostEl = hostEl, this.sharedStylesHost = sharedStylesHost, this.shadowRoot = hostEl.attachShadow({ mode: "open" }), this.sharedStylesHost && this.sharedStylesHost.addHost(this.shadowRoot);
    let styles = component.styles;
    styles = shimStylesContent(component.id, styles).map((s) => s.replace(/%NS%/g, cssVarNamespace));
    for (let style of styles) {
      let styleEl = document.createElement("style");
      nonce && styleEl.setAttribute("nonce", nonce), styleEl.textContent = style, this.shadowRoot.appendChild(styleEl);
    }
    let styleUrls = component.getExternalStyles?.();
    if (styleUrls) for (let styleUrl of styleUrls) {
      let linkEl = createLinkElement(styleUrl, doc);
      nonce && linkEl.setAttribute("nonce", nonce), this.shadowRoot.appendChild(linkEl);
    }
  }
  nodeOrShadowRoot(node) {
    return node === this.hostEl ? this.shadowRoot : node;
  }
  appendChild(parent, newChild) {
    return super.appendChild(this.nodeOrShadowRoot(parent), newChild);
  }
  insertBefore(parent, newChild, refChild) {
    return super.insertBefore(this.nodeOrShadowRoot(parent), newChild, refChild);
  }
  removeChild(_parent, oldChild) {
    return super.removeChild(null, oldChild);
  }
  parentNode(node) {
    return this.nodeOrShadowRoot(super.parentNode(this.nodeOrShadowRoot(node)));
  }
  destroy() {
    this.sharedStylesHost && this.sharedStylesHost.removeHost(this.shadowRoot);
  }
}, NoneEncapsulationDomRenderer = class extends DefaultDomRenderer2 {
  sharedStylesHost;
  removeStylesOnCompDestroy;
  styles;
  styleUrls;
  constructor(eventManager, sharedStylesHost, component, removeStylesOnCompDestroy, doc, ngZone, tracingService, cssVarNamespace, compId) {
    super(eventManager, doc, ngZone, tracingService, cssVarNamespace), this.sharedStylesHost = sharedStylesHost, this.removeStylesOnCompDestroy = removeStylesOnCompDestroy;
    let styles = component.styles, shimmed = compId ? shimStylesContent(compId, styles) : styles;
    this.styles = shimmed.map((s) => s.replace(/%NS%/g, cssVarNamespace)), this.styleUrls = component.getExternalStyles?.(compId);
  }
  applyStyles() {
    this.sharedStylesHost.addStyles(this.styles, this.styleUrls);
  }
  destroy() {
    this.removeStylesOnCompDestroy && allLeavingAnimations.size === 0 && this.sharedStylesHost.removeStyles(this.styles, this.styleUrls);
  }
}, EmulatedEncapsulationDomRenderer2 = class extends NoneEncapsulationDomRenderer {
  contentAttr;
  hostAttr;
  constructor(eventManager, sharedStylesHost, component, appId, removeStylesOnCompDestroy, doc, ngZone, tracingService, cssVarNamespace) {
    let compId = appId + "-" + component.id;
    super(eventManager, sharedStylesHost, component, removeStylesOnCompDestroy, doc, ngZone, tracingService, cssVarNamespace, compId), this.contentAttr = shimContentAttribute(compId), this.hostAttr = shimHostAttribute(compId);
  }
  applyToHost(element) {
    this.applyStyles(), this.setAttribute(element, this.hostAttr, "");
  }
  createElement(parent, name) {
    let el = super.createElement(parent, name);
    return super.setAttribute(el, this.contentAttr, ""), el;
  }
};
var BrowserDomAdapter = class _BrowserDomAdapter extends DomAdapter {
  supportsDOMEvents = true;
  static makeCurrent() {
    setRootDomAdapter(new _BrowserDomAdapter());
  }
  onAndCancel(el, evt, listener, options) {
    return el.addEventListener(evt, listener, options), () => {
      el.removeEventListener(evt, listener, options);
    };
  }
  dispatchEvent(el, evt) {
    el.dispatchEvent(evt);
  }
  remove(node) {
    node.remove();
  }
  createElement(tagName, doc) {
    return doc = doc || this.getDefaultDocument(), doc.createElement(tagName);
  }
  createHtmlDocument() {
    return document.implementation.createHTMLDocument("fakeTitle");
  }
  getDefaultDocument() {
    return document;
  }
  isElementNode(node) {
    return node.nodeType === Node.ELEMENT_NODE;
  }
  isShadowRoot(node) {
    return node instanceof DocumentFragment;
  }
  getGlobalEventTarget(doc, target) {
    return target === "window" ? window : target === "document" ? doc : target === "body" ? doc.body : null;
  }
  getBaseHref(doc) {
    let href = getBaseElementHref();
    return href == null ? null : relativePath(href);
  }
  resetBaseElement() {
    baseElement = null;
  }
  getUserAgent() {
    return window.navigator.userAgent;
  }
  getCookie(name) {
    return parseCookieValue(document.cookie, name);
  }
}, baseElement = null;
function getBaseElementHref() {
  return baseElement = baseElement || document.head.querySelector("base"), baseElement ? baseElement.getAttribute("href") : null;
}
function relativePath(url) {
  return new URL(url, document.baseURI).pathname;
}
var MODIFIER_KEYS = ["alt", "control", "meta", "shift"], _keyMap = { "\b": "Backspace", "	": "Tab", "\x7F": "Delete", "\x1B": "Escape", Del: "Delete", Esc: "Escape", Left: "ArrowLeft", Right: "ArrowRight", Up: "ArrowUp", Down: "ArrowDown", Menu: "ContextMenu", Scroll: "ScrollLock", Win: "OS" }, MODIFIER_KEY_GETTERS = { alt: (event) => event.altKey, control: (event) => event.ctrlKey, meta: (event) => event.metaKey, shift: (event) => event.shiftKey }, KeyEventsPlugin = (() => {
  class KeyEventsPlugin2 extends EventManagerPlugin {
    constructor(doc) {
      super(doc);
    }
    supports(eventName) {
      return KeyEventsPlugin2.parseEventName(eventName) != null;
    }
    addEventListener(element, eventName, handler, options) {
      let parsedEvent = KeyEventsPlugin2.parseEventName(eventName), outsideHandler = KeyEventsPlugin2.eventCallback(parsedEvent.fullKey, handler, this.manager.getZone());
      return this.manager.getZone().runOutsideAngular(() => getDOM().onAndCancel(element, parsedEvent.domEventName, outsideHandler, options));
    }
    static parseEventName(eventName) {
      let parts = eventName.toLowerCase().split("."), domEventName = parts.shift();
      if (parts.length === 0 || !(domEventName === "keydown" || domEventName === "keyup")) return null;
      let key = KeyEventsPlugin2._normalizeKey(parts.pop()), fullKey = "", codeIX = parts.indexOf("code");
      if (codeIX > -1 && (parts.splice(codeIX, 1), fullKey = "code."), MODIFIER_KEYS.forEach((modifierName) => {
        let index = parts.indexOf(modifierName);
        index > -1 && (parts.splice(index, 1), fullKey += modifierName + ".");
      }), fullKey += key, parts.length != 0 || key.length === 0) return null;
      let result = {};
      return result.domEventName = domEventName, result.fullKey = fullKey, result;
    }
    static matchEventFullKeyCode(event, fullKeyCode) {
      let keycode = _keyMap[event.key] || event.key, key = "";
      return fullKeyCode.indexOf("code.") > -1 && (keycode = event.code, key = "code."), keycode == null || !keycode ? false : (keycode = keycode.toLowerCase(), keycode === " " ? keycode = "space" : keycode === "." && (keycode = "dot"), MODIFIER_KEYS.forEach((modifierName) => {
        if (modifierName !== keycode) {
          let modifierGetter = MODIFIER_KEY_GETTERS[modifierName];
          modifierGetter(event) && (key += modifierName + ".");
        }
      }), key += keycode, key === fullKeyCode);
    }
    static eventCallback(fullKey, handler, zone) {
      return (event) => {
        KeyEventsPlugin2.matchEventFullKeyCode(event, fullKey) && zone.runGuarded(() => handler(event));
      };
    }
    static _normalizeKey(keyName) {
      return keyName === "esc" ? "escape" : keyName;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || KeyEventsPlugin2)(\u0275\u0275inject(DOCUMENT));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: KeyEventsPlugin2, factory: KeyEventsPlugin2.\u0275fac });
  }
  return KeyEventsPlugin2;
})();
async function bootstrapApplication(rootComponent, options, context3) {
  let config2 = __spreadValues({ rootComponent }, createProvidersConfig(options, context3));
  return internalCreateApplication(config2);
}
function createProvidersConfig(options, context3) {
  return { platformRef: context3?.platformRef, appProviders: [...BROWSER_MODULE_PROVIDERS, ...options?.providers ?? []], platformProviders: INTERNAL_BROWSER_PLATFORM_PROVIDERS };
}
function initDomAdapter() {
  BrowserDomAdapter.makeCurrent();
}
function errorHandler() {
  return new ErrorHandler();
}
function _document() {
  return setDocument(document), document;
}
var INTERNAL_BROWSER_PLATFORM_PROVIDERS = [{ provide: PLATFORM_ID, useValue: PLATFORM_BROWSER_ID }, { provide: PLATFORM_INITIALIZER, useValue: initDomAdapter, multi: true }, { provide: DOCUMENT, useFactory: _document }];
var BROWSER_MODULE_PROVIDERS = [{ provide: INJECTOR_SCOPE, useValue: "root" }, { provide: ErrorHandler, useFactory: errorHandler }, { provide: EVENT_MANAGER_PLUGINS, useClass: DomEventsPlugin, multi: true }, { provide: EVENT_MANAGER_PLUGINS, useClass: KeyEventsPlugin, multi: true }, DomRendererFactory2, { provide: SHARED_STYLES_HOST, useClass: SharedStylesHost }, { provide: SharedStylesHost, useExisting: SHARED_STYLES_HOST }, EventManager, { provide: RendererFactory2, useExisting: DomRendererFactory2 }, []];
var Title = (() => {
  class Title2 {
    _doc;
    constructor(_doc) {
      this._doc = _doc;
    }
    getTitle() {
      return this._doc.title;
    }
    setTitle(newTitle) {
      this._doc.title = newTitle || "";
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Title2)(\u0275\u0275inject(DOCUMENT));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: Title2, factory: Title2.\u0275fac, providedIn: "root" });
  }
  return Title2;
})();
var PRIMARY_OUTLET = "primary", RouteTitleKey = /* @__PURE__ */ Symbol("RouteTitle"), ParamsAsMap = class {
  params;
  constructor(params) {
    this.params = params || {};
  }
  has(name) {
    return Object.hasOwn(this.params, name);
  }
  get(name) {
    if (this.has(name)) {
      let v = this.params[name];
      return Array.isArray(v) ? v[0] : v;
    }
    return null;
  }
  getAll(name) {
    if (this.has(name)) {
      let v = this.params[name];
      return Array.isArray(v) ? v : [v];
    }
    return [];
  }
  get keys() {
    return Object.keys(this.params);
  }
};
function convertToParamMap(params) {
  return new ParamsAsMap(params);
}
function matchParts(routeParts, urlSegments, posParams) {
  for (let i = 0; i < routeParts.length; i++) {
    let part = routeParts[i], segment = urlSegments[i];
    if (part[0] === ":") posParams[part.substring(1)] = segment;
    else if (part !== segment.path) return false;
  }
  return true;
}
function defaultUrlMatcher(segments, segmentGroup, route) {
  let parts = route.path.split("/"), wildcardIndex = parts.indexOf("**");
  if (wildcardIndex === -1) {
    if (parts.length > segments.length || route.pathMatch === "full" && (segmentGroup.hasChildren() || parts.length < segments.length)) return null;
    let posParams2 = {}, consumed = segments.slice(0, parts.length);
    return matchParts(parts, consumed, posParams2) ? { consumed, posParams: posParams2 } : null;
  }
  if (wildcardIndex !== parts.lastIndexOf("**")) return null;
  let pre = parts.slice(0, wildcardIndex), post2 = parts.slice(wildcardIndex + 1);
  if (pre.length + post2.length > segments.length || route.pathMatch === "full" && segmentGroup.hasChildren() && route.path !== "**") return null;
  let posParams = {};
  return !matchParts(pre, segments.slice(0, pre.length), posParams) || !matchParts(post2, segments.slice(segments.length - post2.length), posParams) ? null : { consumed: segments, posParams };
}
function firstValueFrom(source) {
  return new Promise((resolve, reject) => {
    source.pipe(first()).subscribe({ next: (value) => resolve(value), error: (err) => reject(err) });
  });
}
function shallowEqualArrays(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; ++i) if (!shallowEqual(a[i], b[i])) return false;
  return true;
}
function shallowEqual(a, b) {
  let k1 = a ? getDataKeys(a) : void 0, k2 = b ? getDataKeys(b) : void 0;
  if (!k1 || !k2 || k1.length != k2.length) return false;
  let key;
  for (let i = 0; i < k1.length; i++) if (key = k1[i], !equalArraysOrString(a[key], b[key])) return false;
  return true;
}
function getDataKeys(obj) {
  return [...Object.keys(obj), ...Object.getOwnPropertySymbols(obj)];
}
function equalArraysOrString(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    let aSorted = [...a].sort(), bSorted = [...b].sort();
    return aSorted.every((val, index) => bSorted[index] === val);
  } else return a === b;
}
function last2(a) {
  return a.length > 0 ? a[a.length - 1] : null;
}
function wrapIntoObservable(value) {
  return isObservable(value) ? value : isPromise2(value) ? from(Promise.resolve(value)) : of(value);
}
function wrapIntoPromise(value) {
  return isObservable(value) ? firstValueFrom(value) : Promise.resolve(value);
}
var pathCompareMap = { exact: equalSegmentGroups, subset: containsSegmentGroup }, paramCompareMap = { exact: equalParams, subset: containsParams, ignored: () => true }, exactMatchOptions = { paths: "exact", fragment: "ignored", matrixParams: "ignored", queryParams: "exact" }, subsetMatchOptions = { paths: "subset", fragment: "ignored", matrixParams: "ignored", queryParams: "subset" };
function containsTree(container, containee, options) {
  let matchOptions = __spreadValues(__spreadValues({}, subsetMatchOptions), options || {});
  return pathCompareMap[matchOptions.paths](container.root, containee.root, matchOptions.matrixParams) && paramCompareMap[matchOptions.queryParams](container.queryParams, containee.queryParams) && !(matchOptions.fragment === "exact" && container.fragment !== containee.fragment);
}
function equalParams(container, containee) {
  return shallowEqual(container, containee);
}
function equalSegmentGroups(container, containee, matrixParams) {
  if (!equalPath(container.segments, containee.segments) || !matrixParamsMatch(container.segments, containee.segments, matrixParams) || container.numberOfChildren !== containee.numberOfChildren) return false;
  for (let c in containee.children) if (!container.children[c] || !equalSegmentGroups(container.children[c], containee.children[c], matrixParams)) return false;
  return true;
}
function containsParams(container, containee) {
  return Object.keys(containee).length <= Object.keys(container).length && Object.keys(containee).every((key) => equalArraysOrString(container[key], containee[key]));
}
function containsSegmentGroup(container, containee, matrixParams) {
  return containsSegmentGroupHelper(container, containee, containee.segments, matrixParams);
}
function containsSegmentGroupHelper(container, containee, containeePaths, matrixParams) {
  if (container.segments.length > containeePaths.length) {
    let current = container.segments.slice(0, containeePaths.length);
    return !(!equalPath(current, containeePaths) || containee.hasChildren() || !matrixParamsMatch(current, containeePaths, matrixParams));
  } else if (container.segments.length === containeePaths.length) {
    if (!equalPath(container.segments, containeePaths) || !matrixParamsMatch(container.segments, containeePaths, matrixParams)) return false;
    for (let c in containee.children) if (!container.children[c] || !containsSegmentGroup(container.children[c], containee.children[c], matrixParams)) return false;
    return true;
  } else {
    let current = containeePaths.slice(0, container.segments.length), next = containeePaths.slice(container.segments.length);
    return !equalPath(container.segments, current) || !matrixParamsMatch(container.segments, current, matrixParams) || !container.children[PRIMARY_OUTLET] ? false : containsSegmentGroupHelper(container.children[PRIMARY_OUTLET], containee, next, matrixParams);
  }
}
function matrixParamsMatch(containerPaths, containeePaths, options) {
  return containeePaths.every((containeeSegment, i) => paramCompareMap[options](containerPaths[i].parameters, containeeSegment.parameters));
}
var UrlTree = class {
  root;
  queryParams;
  fragment;
  _queryParamMap;
  constructor(root = new UrlSegmentGroup([], {}), queryParams = {}, fragment = null) {
    this.root = root, this.queryParams = queryParams, this.fragment = fragment;
  }
  get queryParamMap() {
    return this._queryParamMap ??= convertToParamMap(this.queryParams), this._queryParamMap;
  }
  toString() {
    return DEFAULT_SERIALIZER.serialize(this);
  }
}, UrlSegmentGroup = class {
  segments;
  children;
  parent = null;
  constructor(segments, children) {
    this.segments = segments, this.children = children, Object.values(children).forEach((v) => v.parent = this);
  }
  hasChildren() {
    return this.numberOfChildren > 0;
  }
  get numberOfChildren() {
    return Object.keys(this.children).length;
  }
  toString() {
    return serializePaths(this);
  }
}, UrlSegment = class {
  path;
  parameters;
  _parameterMap;
  constructor(path, parameters) {
    this.path = path, this.parameters = parameters;
  }
  get parameterMap() {
    return this._parameterMap ??= convertToParamMap(this.parameters), this._parameterMap;
  }
  toString() {
    return serializePath(this);
  }
};
function equalSegments(as, bs) {
  return equalPath(as, bs) && as.every((a, i) => shallowEqual(a.parameters, bs[i].parameters));
}
function equalPath(as, bs) {
  return as.length !== bs.length ? false : as.every((a, i) => a.path === bs[i].path);
}
function mapChildrenIntoArray(segment, fn) {
  let res = [];
  return Object.entries(segment.children).forEach(([childOutlet, child]) => {
    childOutlet === PRIMARY_OUTLET && (res = res.concat(fn(child, childOutlet)));
  }), Object.entries(segment.children).forEach(([childOutlet, child]) => {
    childOutlet !== PRIMARY_OUTLET && (res = res.concat(fn(child, childOutlet)));
  }), res;
}
var UrlSerializer = (() => {
  class UrlSerializer2 {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || UrlSerializer2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: UrlSerializer2, factory: () => new DefaultUrlSerializer() });
  }
  return UrlSerializer2;
})(), DefaultUrlSerializer = class {
  parse(url) {
    let p = new UrlParser(url);
    return new UrlTree(p.parseRootSegment(), p.parseQueryParams(), p.parseFragment());
  }
  serialize(tree2) {
    let segment = `/${serializeSegment(tree2.root, true)}`, query = serializeQueryParams(tree2.queryParams), fragment = typeof tree2.fragment == "string" ? `#${encodeUriFragment(tree2.fragment)}` : "";
    return `${segment}${query}${fragment}`;
  }
}, DEFAULT_SERIALIZER = new DefaultUrlSerializer();
function serializePaths(segment) {
  return segment.segments.map((p) => serializePath(p)).join("/");
}
function serializeSegment(segment, root) {
  if (!segment.hasChildren()) return serializePaths(segment);
  if (root) {
    let primary = segment.children[PRIMARY_OUTLET] ? serializeSegment(segment.children[PRIMARY_OUTLET], false) : "", children = [];
    return Object.entries(segment.children).forEach(([k, v]) => {
      k !== PRIMARY_OUTLET && children.push(`${k}:${serializeSegment(v, false)}`);
    }), children.length > 0 ? `${primary}(${children.join("//")})` : primary;
  } else {
    let children = mapChildrenIntoArray(segment, (v, k) => k === PRIMARY_OUTLET ? [serializeSegment(segment.children[PRIMARY_OUTLET], false)] : [`${k}:${serializeSegment(v, false)}`]);
    return Object.keys(segment.children).length === 1 && segment.children[PRIMARY_OUTLET] != null ? `${serializePaths(segment)}/${children[0]}` : `${serializePaths(segment)}/(${children.join("//")})`;
  }
}
function encodeUriString(s) {
  return encodeURIComponent(s).replace(/%40/g, "@").replace(/%3A/gi, ":").replace(/%24/g, "$").replace(/%2C/gi, ",");
}
function encodeUriQuery(s) {
  return encodeUriString(s).replace(/%3B/gi, ";");
}
function encodeUriFragment(s) {
  return encodeURI(s);
}
function encodeUriSegment(s) {
  return encodeUriString(s).replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/%26/gi, "&");
}
function decode(s) {
  return decodeURIComponent(s);
}
function decodeQuery(s) {
  return decode(s.replace(/\+/g, "%20"));
}
function serializePath(path) {
  return `${encodeUriSegment(path.path)}${serializeMatrixParams(path.parameters)}`;
}
function serializeMatrixParams(params) {
  return Object.entries(params).map(([key, value]) => `;${encodeUriSegment(key)}=${encodeUriSegment(value)}`).join("");
}
function serializeQueryParams(params) {
  let strParams = Object.entries(params).map(([name, value]) => Array.isArray(value) ? value.map((v) => `${encodeUriQuery(name)}=${encodeUriQuery(v)}`).join("&") : `${encodeUriQuery(name)}=${encodeUriQuery(value)}`).filter((s) => s);
  return strParams.length ? `?${strParams.join("&")}` : "";
}
var SLOW_ELEMENTS_SENTINEL = 1073741824;
function setUrlDerivedKey(target, key, value) {
  Number(key) >= 32 && !Object.hasOwn(target, SLOW_ELEMENTS_SENTINEL) && (target[SLOW_ELEMENTS_SENTINEL] = value, delete target[SLOW_ELEMENTS_SENTINEL]), target[key] = value;
}
var SEGMENT_RE = /^[^\/()?;#]+/;
function matchSegments(str) {
  let match2 = str.match(SEGMENT_RE);
  return match2 ? match2[0] : "";
}
var MATRIX_PARAM_SEGMENT_RE = /^[^\/()?;=#]+/;
function matchMatrixKeySegments(str) {
  let match2 = str.match(MATRIX_PARAM_SEGMENT_RE);
  return match2 ? match2[0] : "";
}
var QUERY_PARAM_RE = /^[^=?&#]+/;
function matchQueryParams(str) {
  let match2 = str.match(QUERY_PARAM_RE);
  return match2 ? match2[0] : "";
}
var QUERY_PARAM_VALUE_RE = /^[^&#]+/;
function matchUrlQueryParamValue(str) {
  let match2 = str.match(QUERY_PARAM_VALUE_RE);
  return match2 ? match2[0] : "";
}
var UrlParser = class {
  url;
  remaining;
  constructor(url) {
    this.url = url, this.remaining = url;
  }
  parseRootSegment() {
    for (; this.consumeOptional("/"); ) ;
    return this.remaining === "" || this.peekStartsWith("?") || this.peekStartsWith("#") ? new UrlSegmentGroup([], {}) : new UrlSegmentGroup([], this.parseChildren());
  }
  parseQueryParams() {
    let params = {};
    if (this.consumeOptional("?")) do
      this.parseQueryParam(params);
    while (this.consumeOptional("&"));
    return params;
  }
  parseFragment() {
    return this.consumeOptional("#") ? decodeURIComponent(this.remaining) : null;
  }
  parseChildren(depth = 0) {
    if (depth > 50) throw new RuntimeError(4010, false);
    if (this.remaining === "") return {};
    this.consumeOptional("/");
    let segments = [];
    for (this.peekStartsWith("(") || segments.push(this.parseSegment()); this.peekStartsWith("/") && !this.peekStartsWith("//") && !this.peekStartsWith("/("); ) this.capture("/"), segments.push(this.parseSegment());
    let children = {};
    this.peekStartsWith("/(") && (this.capture("/"), children = this.parseParens(true, depth));
    let res = {};
    return this.peekStartsWith("(") && (res = this.parseParens(false, depth)), (segments.length > 0 || Object.keys(children).length > 0) && (res[PRIMARY_OUTLET] = new UrlSegmentGroup(segments, children)), res;
  }
  parseSegment() {
    let path = matchSegments(this.remaining);
    if (path === "" && this.peekStartsWith(";")) throw new RuntimeError(4009, false);
    return this.capture(path), new UrlSegment(decode(path), this.parseMatrixParams());
  }
  parseMatrixParams() {
    let params = {};
    for (; this.consumeOptional(";"); ) this.parseParam(params);
    return params;
  }
  parseParam(params) {
    let key = matchMatrixKeySegments(this.remaining);
    if (!key) return;
    this.capture(key);
    let value = "";
    if (this.consumeOptional("=")) {
      let valueMatch = matchSegments(this.remaining);
      valueMatch && (value = valueMatch, this.capture(value));
    }
    setUrlDerivedKey(params, decode(key), decode(value));
  }
  parseQueryParam(params) {
    let key = matchQueryParams(this.remaining);
    if (!key) return;
    this.capture(key);
    let value = "";
    if (this.consumeOptional("=")) {
      let valueMatch = matchUrlQueryParamValue(this.remaining);
      valueMatch && (value = valueMatch, this.capture(value));
    }
    let decodedKey = decodeQuery(key), decodedVal = decodeQuery(value);
    if (Object.hasOwn(params, decodedKey)) {
      let currentVal = params[decodedKey];
      Array.isArray(currentVal) || (currentVal = [currentVal], params[decodedKey] = currentVal), currentVal.push(decodedVal);
    } else params[decodedKey] = decodedVal;
  }
  parseParens(allowPrimary, depth) {
    let segments = /* @__PURE__ */ Object.create(null);
    for (this.capture("("); !this.consumeOptional(")") && this.remaining.length > 0; ) {
      let path = matchSegments(this.remaining), next = this.remaining[path.length];
      if (next !== "/" && next !== ")" && next !== ";") throw new RuntimeError(4010, false);
      let outletName;
      path.indexOf(":") > -1 ? (outletName = path.slice(0, path.indexOf(":")), this.capture(outletName), this.capture(":")) : allowPrimary && (outletName = PRIMARY_OUTLET);
      let children = this.parseChildren(depth + 1), child = Object.keys(children).length === 1 && children[PRIMARY_OUTLET] ? children[PRIMARY_OUTLET] : new UrlSegmentGroup([], children);
      setUrlDerivedKey(segments, outletName ?? PRIMARY_OUTLET, child), this.consumeOptional("//");
    }
    return segments;
  }
  peekStartsWith(str) {
    return this.remaining.startsWith(str);
  }
  consumeOptional(str) {
    return this.peekStartsWith(str) ? (this.remaining = this.remaining.substring(str.length), true) : false;
  }
  capture(str) {
    if (!this.consumeOptional(str)) throw new RuntimeError(4011, false);
  }
};
function createRoot(rootCandidate) {
  return rootCandidate.segments.length > 0 ? new UrlSegmentGroup([], { [PRIMARY_OUTLET]: rootCandidate }) : rootCandidate;
}
function squashSegmentGroup(segmentGroup) {
  let newChildren = /* @__PURE__ */ Object.create(null);
  for (let [childOutlet, child] of Object.entries(segmentGroup.children)) {
    let childCandidate = squashSegmentGroup(child);
    if (childOutlet === PRIMARY_OUTLET && childCandidate.segments.length === 0 && childCandidate.hasChildren()) for (let [grandChildOutlet, grandChild] of Object.entries(childCandidate.children)) setUrlDerivedKey(newChildren, grandChildOutlet, grandChild);
    else (childCandidate.segments.length > 0 || childCandidate.hasChildren()) && setUrlDerivedKey(newChildren, childOutlet, childCandidate);
  }
  let s = new UrlSegmentGroup(segmentGroup.segments, newChildren);
  return mergeTrivialChildren(s);
}
function mergeTrivialChildren(s) {
  if (s.numberOfChildren === 1 && s.children[PRIMARY_OUTLET]) {
    let c = s.children[PRIMARY_OUTLET];
    return new UrlSegmentGroup(s.segments.concat(c.segments), c.children);
  }
  return s;
}
function isUrlTree(v) {
  return v instanceof UrlTree;
}
function createUrlTreeFromSnapshot(relativeTo, commands, queryParams = null, fragment = null, urlSerializer = new DefaultUrlSerializer()) {
  let relativeToUrlSegmentGroup = createSegmentGroupFromRoute(relativeTo);
  return createUrlTreeFromSegmentGroup(relativeToUrlSegmentGroup, commands, queryParams, fragment, urlSerializer);
}
function createSegmentGroupFromRoute(route) {
  let targetGroup;
  function createSegmentGroupFromRouteRecursive(currentRoute) {
    let childOutlets = {};
    for (let childSnapshot of currentRoute.children) {
      let root = createSegmentGroupFromRouteRecursive(childSnapshot);
      childOutlets[childSnapshot.outlet] = root;
    }
    let segmentGroup = new UrlSegmentGroup(currentRoute.url, childOutlets);
    return currentRoute === route && (targetGroup = segmentGroup), segmentGroup;
  }
  let rootCandidate = createSegmentGroupFromRouteRecursive(route.root), rootSegmentGroup = createRoot(rootCandidate);
  return targetGroup ?? rootSegmentGroup;
}
function createUrlTreeFromSegmentGroup(relativeTo, commands, queryParams, fragment, urlSerializer) {
  let root = relativeTo;
  for (; root.parent; ) root = root.parent;
  if (commands.length === 0) return tree(root, root, root, queryParams, fragment, urlSerializer);
  let nav = computeNavigation(commands);
  if (nav.toRoot()) return tree(root, root, new UrlSegmentGroup([], {}), queryParams, fragment, urlSerializer);
  let position = findStartingPositionForTargetGroup(nav, root, relativeTo), newSegmentGroup = position.processChildren ? updateSegmentGroupChildren(position.segmentGroup, position.index, nav.commands) : updateSegmentGroup(position.segmentGroup, position.index, nav.commands);
  return tree(root, position.segmentGroup, newSegmentGroup, queryParams, fragment, urlSerializer);
}
function isMatrixParams(command) {
  return typeof command == "object" && command != null && !command.outlets && !command.segmentPath;
}
function isCommandWithOutlets(command) {
  return typeof command == "object" && command != null && command.outlets;
}
function normalizeQueryParams2(k, v, urlSerializer) {
  k ||= "\u0275";
  let tree2 = new UrlTree();
  return tree2.queryParams = { [k]: v }, urlSerializer.parse(urlSerializer.serialize(tree2)).queryParams[k];
}
function tree(oldRoot, oldSegmentGroup, newSegmentGroup, queryParams, fragment, urlSerializer) {
  let qp = {};
  for (let [key, value] of Object.entries(queryParams ?? {})) qp[key] = Array.isArray(value) ? value.map((v) => normalizeQueryParams2(key, v, urlSerializer)) : normalizeQueryParams2(key, value, urlSerializer);
  let rootCandidate;
  oldRoot === oldSegmentGroup ? rootCandidate = newSegmentGroup : rootCandidate = replaceSegment(oldRoot, oldSegmentGroup, newSegmentGroup);
  let newRoot = createRoot(squashSegmentGroup(rootCandidate));
  return new UrlTree(newRoot, qp, fragment);
}
function replaceSegment(current, oldSegment, newSegment) {
  let children = /* @__PURE__ */ Object.create(null);
  return Object.entries(current.children).forEach(([outletName, c]) => {
    c === oldSegment ? children[outletName] = newSegment : children[outletName] = replaceSegment(c, oldSegment, newSegment);
  }), new UrlSegmentGroup(current.segments, children);
}
var Navigation = class {
  isAbsolute;
  numberOfDoubleDots;
  commands;
  constructor(isAbsolute, numberOfDoubleDots, commands) {
    if (this.isAbsolute = isAbsolute, this.numberOfDoubleDots = numberOfDoubleDots, this.commands = commands, isAbsolute && commands.length > 0 && isMatrixParams(commands[0])) throw new RuntimeError(4003, false);
    let cmdWithOutlet = commands.find(isCommandWithOutlets);
    if (cmdWithOutlet && cmdWithOutlet !== last2(commands)) throw new RuntimeError(4004, false);
  }
  toRoot() {
    return this.isAbsolute && this.commands.length === 1 && this.commands[0] == "/";
  }
};
function computeNavigation(commands) {
  if (typeof commands[0] == "string" && commands.length === 1 && commands[0] === "/") return new Navigation(true, 0, commands);
  let numberOfDoubleDots = 0, isAbsolute = false, res = commands.reduce((res2, cmd, cmdIdx) => {
    if (typeof cmd == "object" && cmd != null) {
      if (cmd.outlets) {
        let outlets = {};
        return Object.entries(cmd.outlets).forEach(([name, commands2]) => {
          outlets[name] = typeof commands2 == "string" ? commands2.split("/") : commands2;
        }), [...res2, { outlets }];
      }
      if (cmd.segmentPath) return [...res2, cmd.segmentPath];
    }
    return typeof cmd != "string" ? [...res2, cmd] : cmdIdx === 0 ? (cmd.split("/").forEach((urlPart, partIndex) => {
      partIndex == 0 && urlPart === "." || (partIndex == 0 && urlPart === "" ? isAbsolute = true : urlPart === ".." ? numberOfDoubleDots++ : urlPart != "" && res2.push(urlPart));
    }), res2) : [...res2, cmd];
  }, []);
  return new Navigation(isAbsolute, numberOfDoubleDots, res);
}
var Position = class {
  segmentGroup;
  processChildren;
  index;
  constructor(segmentGroup, processChildren, index) {
    this.segmentGroup = segmentGroup, this.processChildren = processChildren, this.index = index;
  }
};
function findStartingPositionForTargetGroup(nav, root, target) {
  if (nav.isAbsolute) return new Position(root, true, 0);
  if (!target) return new Position(root, false, NaN);
  if (target.parent === null) return new Position(target, true, 0);
  let modifier = isMatrixParams(nav.commands[0]) ? 0 : 1, index = target.segments.length - 1 + modifier;
  return createPositionApplyingDoubleDots(target, index, nav.numberOfDoubleDots);
}
function createPositionApplyingDoubleDots(group, index, numberOfDoubleDots) {
  let g = group, ci = index, dd = numberOfDoubleDots;
  for (; dd > ci; ) {
    if (dd -= ci, g = g.parent, !g) throw new RuntimeError(4005, false);
    ci = g.segments.length;
  }
  return new Position(g, false, ci - dd);
}
function getOutlets(commands) {
  return isCommandWithOutlets(commands[0]) ? commands[0].outlets : { [PRIMARY_OUTLET]: commands };
}
function updateSegmentGroup(segmentGroup, startIndex, commands) {
  if (segmentGroup ??= new UrlSegmentGroup([], {}), segmentGroup.segments.length === 0 && segmentGroup.hasChildren()) return updateSegmentGroupChildren(segmentGroup, startIndex, commands);
  let m = prefixedWith(segmentGroup, startIndex, commands), slicedCommands = commands.slice(m.commandIndex);
  if (m.match && m.pathIndex < segmentGroup.segments.length) {
    let g = new UrlSegmentGroup(segmentGroup.segments.slice(0, m.pathIndex), {});
    return g.children[PRIMARY_OUTLET] = new UrlSegmentGroup(segmentGroup.segments.slice(m.pathIndex), segmentGroup.children), updateSegmentGroupChildren(g, 0, slicedCommands);
  } else return m.match && slicedCommands.length === 0 ? new UrlSegmentGroup(segmentGroup.segments, {}) : m.match && !segmentGroup.hasChildren() ? createNewSegmentGroup(segmentGroup, startIndex, commands) : m.match ? updateSegmentGroupChildren(segmentGroup, 0, slicedCommands) : createNewSegmentGroup(segmentGroup, startIndex, commands);
}
function updateSegmentGroupChildren(segmentGroup, startIndex, commands) {
  if (commands.length === 0) return new UrlSegmentGroup(segmentGroup.segments, {});
  {
    let outlets = getOutlets(commands), children = /* @__PURE__ */ Object.create(null);
    if (Object.keys(outlets).some((o) => o !== PRIMARY_OUTLET) && segmentGroup.children[PRIMARY_OUTLET] && segmentGroup.numberOfChildren === 1 && segmentGroup.children[PRIMARY_OUTLET].segments.length === 0) {
      let childrenOfEmptyChild = updateSegmentGroupChildren(segmentGroup.children[PRIMARY_OUTLET], startIndex, commands);
      return new UrlSegmentGroup(segmentGroup.segments, childrenOfEmptyChild.children);
    }
    return Object.entries(outlets).forEach(([outlet, commands2]) => {
      typeof commands2 == "string" && (commands2 = [commands2]), commands2 !== null && (children[outlet] = updateSegmentGroup(segmentGroup.children[outlet], startIndex, commands2));
    }), Object.entries(segmentGroup.children).forEach(([childOutlet, child]) => {
      outlets[childOutlet] === void 0 && (children[childOutlet] = child);
    }), new UrlSegmentGroup(segmentGroup.segments, children);
  }
}
function prefixedWith(segmentGroup, startIndex, commands) {
  let currentCommandIndex = 0, currentPathIndex = startIndex, noMatch2 = { match: false, pathIndex: 0, commandIndex: 0 };
  for (; currentPathIndex < segmentGroup.segments.length; ) {
    if (currentCommandIndex >= commands.length) return noMatch2;
    let path = segmentGroup.segments[currentPathIndex], command = commands[currentCommandIndex];
    if (isCommandWithOutlets(command)) break;
    let curr = `${command}`, next = currentCommandIndex < commands.length - 1 ? commands[currentCommandIndex + 1] : null;
    if (currentPathIndex > 0 && curr === void 0) break;
    if (curr && next && typeof next == "object" && next.outlets === void 0) {
      if (!compare(curr, next, path)) return noMatch2;
      currentCommandIndex += 2;
    } else {
      if (!compare(curr, {}, path)) return noMatch2;
      currentCommandIndex++;
    }
    currentPathIndex++;
  }
  return { match: true, pathIndex: currentPathIndex, commandIndex: currentCommandIndex };
}
function createNewSegmentGroup(segmentGroup, startIndex, commands) {
  let paths = segmentGroup.segments.slice(0, startIndex), i = 0;
  for (; i < commands.length; ) {
    let command = commands[i];
    if (isCommandWithOutlets(command)) {
      let children = createNewSegmentChildren(command.outlets);
      return new UrlSegmentGroup(paths, children);
    }
    if (i === 0 && isMatrixParams(commands[0])) {
      let p = segmentGroup.segments[startIndex];
      paths.push(new UrlSegment(p.path, stringify2(commands[0]))), i++;
      continue;
    }
    let curr = isCommandWithOutlets(command) ? command.outlets[PRIMARY_OUTLET] : `${command}`, next = i < commands.length - 1 ? commands[i + 1] : null;
    curr && next && isMatrixParams(next) ? (paths.push(new UrlSegment(curr, stringify2(next))), i += 2) : (paths.push(new UrlSegment(curr, {})), i++);
  }
  return new UrlSegmentGroup(paths, {});
}
function createNewSegmentChildren(outlets) {
  let children = {};
  return Object.entries(outlets).forEach(([outlet, commands]) => {
    typeof commands == "string" && (commands = [commands]), commands !== null && (children[outlet] = createNewSegmentGroup(new UrlSegmentGroup([], {}), 0, commands));
  }), children;
}
function stringify2(params) {
  let res = {};
  return Object.entries(params).forEach(([k, v]) => res[k] = `${v}`), res;
}
function compare(path, params, segment) {
  return path == segment.path && shallowEqual(params, segment.parameters);
}
var OutletContext = class {
  rootInjector;
  outlet = null;
  route = null;
  children;
  attachRef = null;
  get injector() {
    return this.route?.snapshot._environmentInjector ?? this.rootInjector;
  }
  constructor(rootInjector) {
    this.rootInjector = rootInjector, this.children = new ChildrenOutletContexts(this.rootInjector);
  }
  resetChildren() {
    this.children = new ChildrenOutletContexts(this.rootInjector);
  }
}, ChildrenOutletContexts = (() => {
  class ChildrenOutletContexts2 {
    rootInjector;
    contexts = /* @__PURE__ */ new Map();
    constructor(rootInjector) {
      this.rootInjector = rootInjector;
    }
    onChildOutletCreated(childName, outlet) {
      let context3 = this.getOrCreateContext(childName);
      context3.outlet = outlet, this.contexts.set(childName, context3);
    }
    onChildOutletDestroyed(childName) {
      let context3 = this.getContext(childName);
      context3 && (context3.outlet = null, context3.attachRef = null);
    }
    onOutletDeactivated() {
      let contexts = this.contexts;
      return this.contexts = /* @__PURE__ */ new Map(), contexts;
    }
    onOutletReAttached(contexts) {
      this.contexts = contexts;
    }
    getOrCreateContext(childName) {
      let context3 = this.getContext(childName);
      return context3 || (context3 = new OutletContext(this.rootInjector), this.contexts.set(childName, context3)), context3;
    }
    getContext(childName) {
      return this.contexts.get(childName) || null;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ChildrenOutletContexts2)(\u0275\u0275inject(EnvironmentInjector));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: ChildrenOutletContexts2, factory: ChildrenOutletContexts2.\u0275fac, providedIn: "root" });
  }
  return ChildrenOutletContexts2;
})(), Tree = class {
  _root;
  constructor(root) {
    this._root = root;
  }
  get root() {
    return this._root.value;
  }
  parent(t) {
    let p = this.pathFromRoot(t);
    return p.length > 1 ? p[p.length - 2] : null;
  }
  children(t) {
    let n = findNode(t, this._root);
    return n ? n.children.map((t2) => t2.value) : [];
  }
  firstChild(t) {
    let n = findNode(t, this._root);
    return n && n.children.length > 0 ? n.children[0].value : null;
  }
  siblings(t) {
    let p = findPath(t, this._root);
    return p.length < 2 ? [] : p[p.length - 2].children.map((c2) => c2.value).filter((cc) => cc !== t);
  }
  pathFromRoot(t) {
    return findPath(t, this._root).map((s) => s.value);
  }
};
function findNode(value, node) {
  if (value === node.value) return node;
  for (let child of node.children) {
    let node2 = findNode(value, child);
    if (node2) return node2;
  }
  return null;
}
function findPath(value, node) {
  if (value === node.value) return [node];
  for (let child of node.children) {
    let path = findPath(value, child);
    if (path.length) return path.unshift(node), path;
  }
  return [];
}
var TreeNode = class {
  value;
  children;
  constructor(value, children) {
    this.value = value, this.children = children;
  }
  toString() {
    return `TreeNode(${this.value})`;
  }
};
function nodeChildrenAsMap(node) {
  let map2 = {};
  return node && node.children.forEach((child) => map2[child.value.outlet] = child), map2;
}
var RouterState = class extends Tree {
  snapshot;
  constructor(root, snapshot) {
    super(root), this.snapshot = snapshot, setRouterState(this, root);
  }
  toString() {
    return this.snapshot.toString();
  }
};
function createEmptyState(rootComponent, injector) {
  let snapshot = createEmptyStateSnapshot(rootComponent, injector), emptyUrl = new BehaviorSubject([new UrlSegment("", {})]), emptyParams = new BehaviorSubject({}), emptyData = new BehaviorSubject({}), emptyQueryParams = new BehaviorSubject({}), fragment = new BehaviorSubject(""), activated = new ActivatedRoute(emptyUrl, emptyParams, emptyQueryParams, fragment, emptyData, PRIMARY_OUTLET, rootComponent, snapshot.root);
  return activated.snapshot = snapshot.root, new RouterState(new TreeNode(activated, []), snapshot);
}
function createEmptyStateSnapshot(rootComponent, injector) {
  let emptyParams = {}, emptyData = {}, emptyQueryParams = {}, activated = new ActivatedRouteSnapshot([], emptyParams, emptyQueryParams, "", emptyData, PRIMARY_OUTLET, rootComponent, null, {}, injector);
  return new RouterStateSnapshot("", new TreeNode(activated, []));
}
var ActivatedRoute = class {
  urlSubject;
  paramsSubject;
  queryParamsSubject;
  fragmentSubject;
  dataSubject;
  outlet;
  component;
  snapshot;
  _futureSnapshot;
  _routerState;
  _paramMap;
  _queryParamMap;
  title;
  url;
  params;
  queryParams;
  fragment;
  data;
  resources;
  _localInjector;
  pending;
  paramsSignal;
  queryParamsSignal;
  paramMapSignal;
  queryParamMapSignal;
  fragmentSignal;
  dataSignal;
  constructor(urlSubject, paramsSubject, queryParamsSubject, fragmentSubject, dataSubject, outlet, component, futureSnapshot) {
    this.urlSubject = urlSubject, this.paramsSubject = paramsSubject, this.queryParamsSubject = queryParamsSubject, this.fragmentSubject = fragmentSubject, this.dataSubject = dataSubject, this.outlet = outlet, this.component = component, this._futureSnapshot = futureSnapshot, this.title = this.dataSubject?.pipe(map((d) => d[RouteTitleKey])) ?? of(void 0), this.url = urlSubject, this.params = paramsSubject, this.queryParams = queryParamsSubject, this.fragment = fragmentSubject, this.data = dataSubject;
  }
  get routeConfig() {
    return this._futureSnapshot.routeConfig;
  }
  get root() {
    return this._routerState.root;
  }
  get parent() {
    return this._routerState.parent(this);
  }
  get firstChild() {
    return this._routerState.firstChild(this);
  }
  get children() {
    return this._routerState.children(this);
  }
  get pathFromRoot() {
    return this._routerState.pathFromRoot(this);
  }
  get paramMap() {
    return this._paramMap ??= this.params.pipe(map((p) => convertToParamMap(p))), this._paramMap;
  }
  get queryParamMap() {
    return this._queryParamMap ??= this.queryParams.pipe(map((p) => convertToParamMap(p))), this._queryParamMap;
  }
  toString() {
    return this.snapshot ? this.snapshot.toString() : `Future(${this._futureSnapshot})`;
  }
  _setPending(snapshot) {
    this._futureSnapshot = snapshot, this.pending?.set(true);
  }
}, DEFAULT_PARAMS_INHERITANCE_STRATEGY = "always";
function getInherited(route, parent, paramsInheritanceStrategy) {
  let inherited, { routeConfig } = route;
  return parent !== null && (paramsInheritanceStrategy === "always" || routeConfig?.path === "" || !parent.component && !parent.routeConfig?.loadComponent) ? inherited = { params: __spreadValues(__spreadValues({}, parent.params), route.params), data: __spreadValues(__spreadValues({}, parent.data), route.data), resolve: __spreadValues(__spreadValues(__spreadValues(__spreadValues({}, route.data), parent.data), routeConfig?.data), route._resolvedData) } : inherited = { params: __spreadValues({}, route.params), data: __spreadValues({}, route.data), resolve: __spreadValues(__spreadValues({}, route.data), route._resolvedData ?? {}) }, routeConfig && hasStaticTitle(routeConfig) && (inherited.resolve[RouteTitleKey] = routeConfig.title), inherited;
}
var ActivatedRouteSnapshot = class {
  url;
  params;
  queryParams;
  fragment;
  data;
  outlet;
  component;
  routeConfig;
  _resolve;
  _resolvedData;
  _routerState;
  _paramMap;
  _queryParamMap;
  _environmentInjector;
  resources;
  get title() {
    return this.data?.[RouteTitleKey];
  }
  constructor(url, params, queryParams, fragment, data, outlet, component, routeConfig, resolve, environmentInjector) {
    this.url = url, this.params = params, this.queryParams = queryParams, this.fragment = fragment, this.data = data, this.outlet = outlet, this.component = component, this.routeConfig = routeConfig, this._resolve = resolve, this._environmentInjector = environmentInjector;
  }
  get root() {
    return this._routerState.root;
  }
  get parent() {
    return this._routerState.parent(this);
  }
  get firstChild() {
    return this._routerState.firstChild(this);
  }
  get children() {
    return this._routerState.children(this);
  }
  get pathFromRoot() {
    return this._routerState.pathFromRoot(this);
  }
  get paramMap() {
    return this._paramMap ??= convertToParamMap(this.params), this._paramMap;
  }
  get queryParamMap() {
    return this._queryParamMap ??= convertToParamMap(this.queryParams), this._queryParamMap;
  }
  toString() {
    let url = this.url.map((segment) => segment.toString()).join("/"), matched = this.routeConfig ? this.routeConfig.path : "";
    return `Route(url:'${url}', path:'${matched}')`;
  }
}, RouterStateSnapshot = class extends Tree {
  url;
  constructor(url, root) {
    super(root), this.url = url, setRouterState(this, root);
  }
  toString() {
    return serializeNode(this._root);
  }
};
function setRouterState(state, node) {
  node.value._routerState = state, node.children.forEach((c) => setRouterState(state, c));
}
function serializeNode(node) {
  let c = node.children.length > 0 ? ` { ${node.children.map(serializeNode).join(", ")} } ` : "";
  return `${node.value}${c}`;
}
function advanceActivatedRoute(route) {
  if (route.snapshot) {
    let currentSnapshot = route.snapshot, nextSnapshot = route._futureSnapshot;
    route.snapshot = nextSnapshot, shallowEqual(currentSnapshot.queryParams, nextSnapshot.queryParams) || route.queryParamsSubject.next(nextSnapshot.queryParams), currentSnapshot.fragment !== nextSnapshot.fragment && route.fragmentSubject.next(nextSnapshot.fragment), shallowEqual(currentSnapshot.params, nextSnapshot.params) || route.paramsSubject.next(nextSnapshot.params), shallowEqualArrays(currentSnapshot.url, nextSnapshot.url) || route.urlSubject.next(nextSnapshot.url), shallowEqual(currentSnapshot.data, nextSnapshot.data) || route.dataSubject.next(nextSnapshot.data);
  } else route.snapshot = route._futureSnapshot, route.dataSubject.next(route._futureSnapshot.data);
}
function equalParamsAndUrlSegments(a, b) {
  let equalUrlParams = shallowEqual(a.params, b.params) && equalSegments(a.url, b.url), parentsMismatch = !a.parent != !b.parent;
  return equalUrlParams && !parentsMismatch && (!a.parent || equalParamsAndUrlSegments(a.parent, b.parent));
}
function hasStaticTitle(config2) {
  return typeof config2.title == "string" || config2.title === null;
}
var ROUTER_OUTLET_DATA = new InjectionToken(""), RouterOutlet = (() => {
  class RouterOutlet2 {
    activated = null;
    get activatedComponentRef() {
      return this.activated;
    }
    _activatedRoute = null;
    name = PRIMARY_OUTLET;
    activateEvents = new EventEmitter();
    deactivateEvents = new EventEmitter();
    attachEvents = new EventEmitter();
    detachEvents = new EventEmitter();
    routerOutletData = input();
    parentContexts = inject2(ChildrenOutletContexts);
    location = inject2(ViewContainerRef);
    changeDetector = inject2(ChangeDetectorRef);
    inputBinder = inject2(INPUT_BINDER, { optional: true });
    supportsBindingToComponentInputs = true;
    ngOnChanges(changes) {
      if (changes.name) {
        let { firstChange, previousValue } = changes.name;
        if (firstChange) return;
        this.isTrackedInParentContexts(previousValue) && (this.deactivate(), this.parentContexts.onChildOutletDestroyed(previousValue)), this.initializeOutletWithName();
      }
    }
    ngOnDestroy() {
      this.isTrackedInParentContexts(this.name) && this.parentContexts.onChildOutletDestroyed(this.name), this.inputBinder?.unsubscribeFromRouteData(this);
    }
    isTrackedInParentContexts(outletName) {
      return this.parentContexts.getContext(outletName)?.outlet === this;
    }
    ngOnInit() {
      this.initializeOutletWithName();
    }
    initializeOutletWithName() {
      if (this.parentContexts.onChildOutletCreated(this.name, this), this.activated) return;
      let context3 = this.parentContexts.getContext(this.name);
      context3?.route && (context3.attachRef ? this.attach(context3.attachRef, context3.route) : this.activateWith(context3.route, context3.injector));
    }
    get isActivated() {
      return !!this.activated;
    }
    get component() {
      if (!this.activated) throw new RuntimeError(4012, false);
      return this.activated.instance;
    }
    get activatedRoute() {
      if (!this.activated) throw new RuntimeError(4012, false);
      return this._activatedRoute;
    }
    get activatedRouteData() {
      return this._activatedRoute ? this._activatedRoute.snapshot.data : {};
    }
    detach() {
      if (!this.activated) throw new RuntimeError(4012, false);
      this.location.detach();
      let cmp = this.activated;
      return this.activated = null, this._activatedRoute = null, this.detachEvents.emit(cmp.instance), cmp;
    }
    attach(ref, activatedRoute) {
      this.activated = ref, this._activatedRoute = activatedRoute, this.location.insert(ref.hostView), this.inputBinder?.bindActivatedRouteToOutletComponent(this, this.location.injector), this.attachEvents.emit(ref.instance);
    }
    deactivate() {
      if (this.activated) {
        let c = this.component;
        this.activated.destroy(), this.activated = null, this._activatedRoute = null, this.deactivateEvents.emit(c);
      }
    }
    activateWith(activatedRoute, environmentInjector) {
      if (this.isActivated) throw new RuntimeError(4013, false);
      this._activatedRoute = activatedRoute;
      let location2 = this.location, component = activatedRoute.snapshot.component, childContexts = this.parentContexts.getOrCreateContext(this.name).children, injector = new OutletInjector(activatedRoute, childContexts, location2.injector, this.routerOutletData);
      this.activated = location2.createComponent(component, { index: location2.length, injector, environmentInjector }), this.changeDetector.markForCheck(), this.inputBinder?.bindActivatedRouteToOutletComponent(this, this.location.injector), this.activateEvents.emit(this.activated.instance);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || RouterOutlet2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: RouterOutlet2, selectors: [["router-outlet"]], inputs: { name: "name", routerOutletData: [1, "routerOutletData"] }, outputs: { activateEvents: "activate", deactivateEvents: "deactivate", attachEvents: "attach", detachEvents: "detach" }, exportAs: ["outlet"], features: [\u0275\u0275NgOnChangesFeature] });
  }
  return RouterOutlet2;
})(), OutletInjector = class {
  route;
  childContexts;
  parent;
  outletData;
  constructor(route, childContexts, parent, outletData) {
    this.route = route, this.childContexts = childContexts, this.parent = parent, this.outletData = outletData;
  }
  get(token, notFoundValue) {
    return token === ActivatedRoute ? this.route : token === ChildrenOutletContexts ? this.childContexts : token === ROUTER_OUTLET_DATA ? this.outletData : this.parent.get(token, notFoundValue);
  }
}, INPUT_BINDER = new InjectionToken(""), RoutedComponentInputBinder = (() => {
  class RoutedComponentInputBinder2 {
    options;
    feature;
    outletDataSubscriptions = /* @__PURE__ */ new Map();
    outletSeenKeys = /* @__PURE__ */ new Map();
    outletEffects = /* @__PURE__ */ new Map();
    constructor(options, feature = null) {
      this.options = options, this.feature = feature, this.options.queryParams ??= true;
    }
    bindActivatedRouteToOutletComponent(outlet, injector) {
      this.unsubscribeFromRouteData(outlet), this.subscribeToRouteData(outlet, injector);
    }
    unsubscribeFromRouteData(outlet) {
      this.outletDataSubscriptions.get(outlet)?.unsubscribe(), this.outletDataSubscriptions.delete(outlet), this.outletSeenKeys.delete(outlet), this.outletEffects.get(outlet)?.forEach((effect2) => effect2.destroy()), this.outletEffects.delete(outlet);
    }
    subscribeToRouteData(outlet, injector) {
      let { activatedRoute } = outlet, effects = [], keysBoundToBlockingResources = [];
      if (this.feature?.createResourceOutletBindingEffects && outlet.activatedComponentRef) {
        let { handledKeys, createdEffects } = this.feature.createResourceOutletBindingEffects(outlet.activatedComponentRef, activatedRoute);
        effects.push(...createdEffects), keysBoundToBlockingResources = handledKeys;
      }
      effects.length > 0 && this.outletEffects.set(outlet, effects);
      let dataSubscription = combineLatest([this.options.queryParams ? activatedRoute.queryParams : of({}), activatedRoute.params, activatedRoute.data]).pipe(switchMap(([queryParams, params, data], index) => (data = __spreadValues(__spreadValues(__spreadValues(__spreadValues({}, queryParams), params), data), activatedRoute.resources), index === 0 ? of(data) : Promise.resolve(data)))).subscribe((data) => {
        if (!outlet.isActivated || !outlet.activatedComponentRef || outlet.activatedRoute !== activatedRoute || activatedRoute.component === null) {
          this.unsubscribeFromRouteData(outlet);
          return;
        }
        let currentMirror = reflectComponentType(activatedRoute.component);
        if (!currentMirror) {
          this.unsubscribeFromRouteData(outlet);
          return;
        }
        let seenKeys = this.outletSeenKeys.get(outlet);
        seenKeys || (seenKeys = /* @__PURE__ */ new Set(), this.outletSeenKeys.set(outlet, seenKeys));
        for (let key of Object.keys(data)) seenKeys.add(key);
        let behavior = this.options.unmatchedInputBehavior ?? "alwaysUndefined";
        for (let { templateName } of currentMirror.inputs) {
          if (keysBoundToBlockingResources.includes(templateName)) continue;
          let value = data[templateName];
          (value !== void 0 || behavior === "alwaysUndefined" || seenKeys.has(templateName)) && outlet.activatedComponentRef.setInput(templateName, value);
        }
      });
      this.outletDataSubscriptions.set(outlet, dataSubscription);
    }
    static \u0275fac = function(__ngFactoryType__) {
      \u0275\u0275invalidFactory();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: RoutedComponentInputBinder2, factory: RoutedComponentInputBinder2.\u0275fac });
  }
  return RoutedComponentInputBinder2;
})(), \u0275EmptyOutletComponent = (() => {
  class \u0275EmptyOutletComponent2 {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || \u0275EmptyOutletComponent2)();
    };
    static \u0275cmp = \u0275\u0275defineComponent({ type: \u0275EmptyOutletComponent2, selectors: [["ng-component"]], exportAs: ["emptyRouterOutlet"], decls: 1, vars: 0, template: function(rf, ctx) {
      rf & 1 && \u0275\u0275element(0, "router-outlet");
    }, dependencies: [RouterOutlet], encapsulation: 2, changeDetection: 1 });
  }
  return \u0275EmptyOutletComponent2;
})();
function standardizeConfig(r) {
  let children = r.children && r.children.map(standardizeConfig), c = children ? __spreadProps(__spreadValues({}, r), { children }) : __spreadValues({}, r);
  return !c.component && !c.loadComponent && (children || c.loadChildren) && c.outlet && c.outlet !== PRIMARY_OUTLET && (c.component = \u0275EmptyOutletComponent), c;
}
var IMPERATIVE_NAVIGATION = "imperative", EventType = (function(EventType2) {
  return EventType2[EventType2.NavigationStart = 0] = "NavigationStart", EventType2[EventType2.NavigationEnd = 1] = "NavigationEnd", EventType2[EventType2.NavigationCancel = 2] = "NavigationCancel", EventType2[EventType2.NavigationError = 3] = "NavigationError", EventType2[EventType2.RoutesRecognized = 4] = "RoutesRecognized", EventType2[EventType2.ResolveStart = 5] = "ResolveStart", EventType2[EventType2.ResolveEnd = 6] = "ResolveEnd", EventType2[EventType2.GuardsCheckStart = 7] = "GuardsCheckStart", EventType2[EventType2.GuardsCheckEnd = 8] = "GuardsCheckEnd", EventType2[EventType2.RouteConfigLoadStart = 9] = "RouteConfigLoadStart", EventType2[EventType2.RouteConfigLoadEnd = 10] = "RouteConfigLoadEnd", EventType2[EventType2.ChildActivationStart = 11] = "ChildActivationStart", EventType2[EventType2.ChildActivationEnd = 12] = "ChildActivationEnd", EventType2[EventType2.ActivationStart = 13] = "ActivationStart", EventType2[EventType2.ActivationEnd = 14] = "ActivationEnd", EventType2[EventType2.Scroll = 15] = "Scroll", EventType2[EventType2.NavigationSkipped = 16] = "NavigationSkipped", EventType2;
})(EventType || {}), RouterEvent = class {
  id;
  url;
  constructor(id, url) {
    this.id = id, this.url = url;
  }
}, NavigationStart = class extends RouterEvent {
  type = EventType.NavigationStart;
  navigationTrigger;
  restoredState;
  constructor(id, url, navigationTrigger = "imperative", restoredState = null) {
    super(id, url), this.navigationTrigger = navigationTrigger, this.restoredState = restoredState;
  }
  toString() {
    return `NavigationStart(id: ${this.id}, url: '${this.url}')`;
  }
}, NavigationEnd = class extends RouterEvent {
  urlAfterRedirects;
  type = EventType.NavigationEnd;
  constructor(id, url, urlAfterRedirects) {
    super(id, url), this.urlAfterRedirects = urlAfterRedirects;
  }
  toString() {
    return `NavigationEnd(id: ${this.id}, url: '${this.url}', urlAfterRedirects: '${this.urlAfterRedirects}')`;
  }
}, NavigationCancellationCode = (function(NavigationCancellationCode2) {
  return NavigationCancellationCode2[NavigationCancellationCode2.Redirect = 0] = "Redirect", NavigationCancellationCode2[NavigationCancellationCode2.SupersededByNewNavigation = 1] = "SupersededByNewNavigation", NavigationCancellationCode2[NavigationCancellationCode2.NoDataFromResolver = 2] = "NoDataFromResolver", NavigationCancellationCode2[NavigationCancellationCode2.GuardRejected = 3] = "GuardRejected", NavigationCancellationCode2[NavigationCancellationCode2.Aborted = 4] = "Aborted", NavigationCancellationCode2;
})(NavigationCancellationCode || {}), NavigationSkippedCode = (function(NavigationSkippedCode2) {
  return NavigationSkippedCode2[NavigationSkippedCode2.IgnoredSameUrlNavigation = 0] = "IgnoredSameUrlNavigation", NavigationSkippedCode2[NavigationSkippedCode2.IgnoredByUrlHandlingStrategy = 1] = "IgnoredByUrlHandlingStrategy", NavigationSkippedCode2;
})(NavigationSkippedCode || {}), NavigationCancel = class extends RouterEvent {
  reason;
  code;
  type = EventType.NavigationCancel;
  constructor(id, url, reason, code) {
    super(id, url), this.reason = reason, this.code = code;
  }
  toString() {
    return `NavigationCancel(id: ${this.id}, url: '${this.url}')`;
  }
};
function isRedirectingEvent(event) {
  return event instanceof NavigationCancel && (event.code === NavigationCancellationCode.Redirect || event.code === NavigationCancellationCode.SupersededByNewNavigation);
}
var NavigationSkipped = class extends RouterEvent {
  reason;
  code;
  type = EventType.NavigationSkipped;
  constructor(id, url, reason, code) {
    super(id, url), this.reason = reason, this.code = code;
  }
}, NavigationError = class extends RouterEvent {
  error;
  target;
  type = EventType.NavigationError;
  constructor(id, url, error, target) {
    super(id, url), this.error = error, this.target = target;
  }
  toString() {
    return `NavigationError(id: ${this.id}, url: '${this.url}', error: ${this.error})`;
  }
}, RoutesRecognized = class extends RouterEvent {
  urlAfterRedirects;
  state;
  type = EventType.RoutesRecognized;
  constructor(id, url, urlAfterRedirects, state) {
    super(id, url), this.urlAfterRedirects = urlAfterRedirects, this.state = state;
  }
  toString() {
    return `RoutesRecognized(id: ${this.id}, url: '${this.url}', urlAfterRedirects: '${this.urlAfterRedirects}', state: ${this.state})`;
  }
}, GuardsCheckStart = class extends RouterEvent {
  urlAfterRedirects;
  state;
  type = EventType.GuardsCheckStart;
  constructor(id, url, urlAfterRedirects, state) {
    super(id, url), this.urlAfterRedirects = urlAfterRedirects, this.state = state;
  }
  toString() {
    return `GuardsCheckStart(id: ${this.id}, url: '${this.url}', urlAfterRedirects: '${this.urlAfterRedirects}', state: ${this.state})`;
  }
}, GuardsCheckEnd = class extends RouterEvent {
  urlAfterRedirects;
  state;
  shouldActivate;
  type = EventType.GuardsCheckEnd;
  constructor(id, url, urlAfterRedirects, state, shouldActivate) {
    super(id, url), this.urlAfterRedirects = urlAfterRedirects, this.state = state, this.shouldActivate = shouldActivate;
  }
  toString() {
    return `GuardsCheckEnd(id: ${this.id}, url: '${this.url}', urlAfterRedirects: '${this.urlAfterRedirects}', state: ${this.state}, shouldActivate: ${this.shouldActivate})`;
  }
}, ResolveStart = class extends RouterEvent {
  urlAfterRedirects;
  state;
  type = EventType.ResolveStart;
  constructor(id, url, urlAfterRedirects, state) {
    super(id, url), this.urlAfterRedirects = urlAfterRedirects, this.state = state;
  }
  toString() {
    return `ResolveStart(id: ${this.id}, url: '${this.url}', urlAfterRedirects: '${this.urlAfterRedirects}', state: ${this.state})`;
  }
}, ResolveEnd = class extends RouterEvent {
  urlAfterRedirects;
  state;
  type = EventType.ResolveEnd;
  constructor(id, url, urlAfterRedirects, state) {
    super(id, url), this.urlAfterRedirects = urlAfterRedirects, this.state = state;
  }
  toString() {
    return `ResolveEnd(id: ${this.id}, url: '${this.url}', urlAfterRedirects: '${this.urlAfterRedirects}', state: ${this.state})`;
  }
}, RouteConfigLoadStart = class {
  route;
  type = EventType.RouteConfigLoadStart;
  constructor(route) {
    this.route = route;
  }
  toString() {
    return `RouteConfigLoadStart(path: ${this.route.path})`;
  }
}, RouteConfigLoadEnd = class {
  route;
  type = EventType.RouteConfigLoadEnd;
  constructor(route) {
    this.route = route;
  }
  toString() {
    return `RouteConfigLoadEnd(path: ${this.route.path})`;
  }
}, ChildActivationStart = class {
  snapshot;
  type = EventType.ChildActivationStart;
  constructor(snapshot) {
    this.snapshot = snapshot;
  }
  toString() {
    return `ChildActivationStart(path: '${this.snapshot.routeConfig && this.snapshot.routeConfig.path || ""}')`;
  }
}, ChildActivationEnd = class {
  snapshot;
  type = EventType.ChildActivationEnd;
  constructor(snapshot) {
    this.snapshot = snapshot;
  }
  toString() {
    return `ChildActivationEnd(path: '${this.snapshot.routeConfig && this.snapshot.routeConfig.path || ""}')`;
  }
}, ActivationStart = class {
  snapshot;
  type = EventType.ActivationStart;
  constructor(snapshot) {
    this.snapshot = snapshot;
  }
  toString() {
    return `ActivationStart(path: '${this.snapshot.routeConfig && this.snapshot.routeConfig.path || ""}')`;
  }
}, ActivationEnd = class {
  snapshot;
  type = EventType.ActivationEnd;
  constructor(snapshot) {
    this.snapshot = snapshot;
  }
  toString() {
    return `ActivationEnd(path: '${this.snapshot.routeConfig && this.snapshot.routeConfig.path || ""}')`;
  }
};
var BeforeActivateRoutes = class {
}, BeforeRoutesRecognized = class {
}, RedirectRequest = class {
  url;
  navigationBehaviorOptions;
  constructor(url, navigationBehaviorOptions) {
    this.url = url, this.navigationBehaviorOptions = navigationBehaviorOptions;
  }
};
function isPublicRouterEvent(e) {
  return !(e instanceof BeforeActivateRoutes) && !(e instanceof RedirectRequest) && !(e instanceof BeforeRoutesRecognized);
}
function createRouterState(routeReuseStrategy, curr, prevState) {
  let newlyCreatedRoutes = /* @__PURE__ */ new Set(), root = createNode(routeReuseStrategy, curr._root, prevState ? prevState._root : void 0, newlyCreatedRoutes);
  return { newlyCreatedRoutes, state: new RouterState(root, curr) };
}
function createNode(routeReuseStrategy, curr, prevState, newlyCreatedRoutes) {
  if (prevState && routeReuseStrategy.shouldReuseRoute(curr.value, prevState.value.snapshot)) {
    let value = prevState.value;
    value._setPending(curr.value);
    let children = createOrReuseChildren(routeReuseStrategy, curr, prevState, newlyCreatedRoutes);
    return new TreeNode(value, children);
  } else {
    if (routeReuseStrategy.shouldAttach(curr.value)) {
      let detachedRouteHandle = routeReuseStrategy.retrieve(curr.value);
      if (detachedRouteHandle !== null) {
        let tree2 = detachedRouteHandle.route;
        return tree2.value._setPending(curr.value), tree2.children = curr.children.map((c) => createNode(routeReuseStrategy, c, void 0, newlyCreatedRoutes)), tree2;
      }
    }
    let value = createActivatedRoute(curr.value);
    value._setPending(curr.value), newlyCreatedRoutes.add(value);
    let children = curr.children.map((c) => createNode(routeReuseStrategy, c, void 0, newlyCreatedRoutes));
    return new TreeNode(value, children);
  }
}
function createOrReuseChildren(routeReuseStrategy, curr, prevState, newlyCreatedRoutes) {
  return curr.children.map((child) => {
    for (let p of prevState.children) if (routeReuseStrategy.shouldReuseRoute(child.value, p.value.snapshot)) return createNode(routeReuseStrategy, child, p, newlyCreatedRoutes);
    return createNode(routeReuseStrategy, child, void 0, newlyCreatedRoutes);
  });
}
function createActivatedRoute(c) {
  return new ActivatedRoute(new BehaviorSubject(c.url), new BehaviorSubject(c.params), new BehaviorSubject(c.queryParams), new BehaviorSubject(c.fragment), new BehaviorSubject(c.data), c.outlet, c.component, c);
}
var RedirectCommand = class _RedirectCommand extends Error {
  redirectTo;
  navigationBehaviorOptions;
  constructor(redirectTo, navigationBehaviorOptions) {
    super(), this.redirectTo = redirectTo, this.navigationBehaviorOptions = navigationBehaviorOptions, Object.setPrototypeOf(this, _RedirectCommand.prototype);
  }
}, NAVIGATION_CANCELING_ERROR = "ngNavigationCancelingError";
function redirectingNavigationError(urlSerializer, redirect) {
  let { redirectTo, navigationBehaviorOptions } = isUrlTree(redirect) ? { redirectTo: redirect, navigationBehaviorOptions: void 0 } : redirect, error = navigationCancelingError(false, NavigationCancellationCode.Redirect);
  return error.url = redirectTo, error.navigationBehaviorOptions = navigationBehaviorOptions, error;
}
function navigationCancelingError(message, code) {
  let error = new Error(`NavigationCancelingError: ${message || ""}`);
  return error[NAVIGATION_CANCELING_ERROR] = true, error.cancellationCode = code, error;
}
function isRedirectingNavigationCancelingError(error) {
  return isNavigationCancelingError(error) && isUrlTree(error.url);
}
function isNavigationCancelingError(error) {
  return !!error && error[NAVIGATION_CANCELING_ERROR];
}
var ActivateRoutes = class {
  routeReuseStrategy;
  futureState;
  currState;
  forwardEvent;
  inputBindingEnabled;
  constructor(routeReuseStrategy, futureState, currState, forwardEvent, inputBindingEnabled) {
    this.routeReuseStrategy = routeReuseStrategy, this.futureState = futureState, this.currState = currState, this.forwardEvent = forwardEvent, this.inputBindingEnabled = inputBindingEnabled;
  }
  activate(parentContexts) {
    let futureRoot = this.futureState._root, currRoot = this.currState ? this.currState._root : null;
    this.deactivateChildRoutes(futureRoot, currRoot, parentContexts), advanceActivatedRoute(this.futureState.root), this.activateChildRoutes(futureRoot, currRoot, parentContexts);
  }
  deactivateChildRoutes(futureNode, currNode, contexts) {
    let children = nodeChildrenAsMap(currNode);
    futureNode.children.forEach((futureChild) => {
      let childOutletName = futureChild.value.outlet;
      this.deactivateRoutes(futureChild, children[childOutletName], contexts), delete children[childOutletName];
    }), Object.values(children).forEach((v) => {
      this.deactivateRouteAndItsChildren(v, contexts);
    });
  }
  deactivateRoutes(futureNode, currNode, parentContext) {
    let future = futureNode.value, curr = currNode ? currNode.value : null;
    if (future === curr) if (future.component) {
      let context3 = parentContext.getContext(future.outlet);
      context3 && this.deactivateChildRoutes(futureNode, currNode, context3.children);
    } else this.deactivateChildRoutes(futureNode, currNode, parentContext);
    else curr && this.deactivateRouteAndItsChildren(currNode, parentContext);
  }
  deactivateRouteAndItsChildren(route, parentContexts) {
    route.value.component && this.routeReuseStrategy.shouldDetach(route.value.snapshot) ? this.detachAndStoreRouteSubtree(route, parentContexts) : this.deactivateRouteAndOutlet(route, parentContexts);
  }
  detachAndStoreRouteSubtree(route, parentContexts) {
    let context3 = parentContexts.getContext(route.value.outlet), contexts = context3 && route.value.component ? context3.children : parentContexts, children = nodeChildrenAsMap(route);
    for (let treeNode of Object.values(children)) this.deactivateRouteAndItsChildren(treeNode, contexts);
    if (context3 && context3.outlet) {
      let componentRef = context3.outlet.detach(), contexts2 = context3.children.contexts;
      context3.resetChildren(), this.routeReuseStrategy.store(route.value.snapshot, { componentRef, route, contexts: contexts2 });
    }
  }
  deactivateRouteAndOutlet(route, parentContexts) {
    let context3 = parentContexts.getContext(route.value.outlet), contexts = context3 && route.value.component ? context3.children : parentContexts, children = nodeChildrenAsMap(route);
    for (let treeNode of Object.values(children)) this.deactivateRouteAndItsChildren(treeNode, contexts);
    context3 && (context3.outlet && (context3.outlet.deactivate(), context3.children.onOutletDeactivated()), context3.attachRef = null, context3.route = null), route.value._localInjector?.destroy();
  }
  activateChildRoutes(futureNode, currNode, contexts) {
    let children = nodeChildrenAsMap(currNode);
    futureNode.children.forEach((c) => {
      this.activateRoutes(c, children[c.value.outlet], contexts), this.forwardEvent(new ActivationEnd(c.value.snapshot));
    }), futureNode.children.length && this.forwardEvent(new ChildActivationEnd(futureNode.value.snapshot));
  }
  activateRoutes(futureNode, currNode, parentContexts) {
    let future = futureNode.value, curr = currNode ? currNode.value : null;
    if (advanceActivatedRoute(future), future === curr) if (future.component) {
      let context3 = parentContexts.getOrCreateContext(future.outlet);
      this.activateChildRoutes(futureNode, currNode, context3.children);
    } else this.activateChildRoutes(futureNode, currNode, parentContexts);
    else if (future.component) {
      let context3 = parentContexts.getOrCreateContext(future.outlet);
      if (this.routeReuseStrategy.shouldAttach(future.snapshot)) {
        let stored = this.routeReuseStrategy.retrieve(future.snapshot);
        this.routeReuseStrategy.store(future.snapshot, null), context3.children.onOutletReAttached(stored.contexts), context3.attachRef = stored.componentRef, context3.route = stored.route.value, context3.outlet && context3.outlet.attach(stored.componentRef, stored.route.value), advanceActivatedRoute(stored.route.value), this.activateChildRoutes(futureNode, null, context3.children);
      } else context3.attachRef = null, context3.route = future, context3.outlet && context3.outlet.activateWith(future, context3.injector), this.activateChildRoutes(futureNode, null, context3.children);
    } else this.activateChildRoutes(futureNode, null, parentContexts);
  }
}, CanActivate = class {
  path;
  route;
  constructor(path) {
    this.path = path, this.route = this.path[this.path.length - 1];
  }
}, CanDeactivate = class {
  component;
  route;
  constructor(component, route) {
    this.component = component, this.route = route;
  }
};
function getAllRouteGuards(future, curr, parentContexts) {
  let futureRoot = future._root, currRoot = curr ? curr._root : null;
  return getChildRouteGuards(futureRoot, currRoot, parentContexts, [futureRoot.value]);
}
function getCanActivateChild(p) {
  let canActivateChild = p.routeConfig ? p.routeConfig.canActivateChild : null;
  return !canActivateChild || canActivateChild.length === 0 ? null : { node: p, guards: canActivateChild };
}
function getTokenOrFunctionIdentity(tokenOrFunction, injector) {
  let NOT_FOUND3 = /* @__PURE__ */ Symbol(), result = injector.get(tokenOrFunction, NOT_FOUND3);
  return result === NOT_FOUND3 ? typeof tokenOrFunction == "function" && !isInjectable(tokenOrFunction) ? tokenOrFunction : injector.get(tokenOrFunction) : result;
}
function getChildRouteGuards(futureNode, currNode, contexts, futurePath, checks = { canDeactivateChecks: [], canActivateChecks: [] }) {
  let prevChildren = nodeChildrenAsMap(currNode);
  return futureNode.children.forEach((c) => {
    getRouteGuards(c, prevChildren[c.value.outlet], contexts, futurePath.concat([c.value]), checks), delete prevChildren[c.value.outlet];
  }), Object.entries(prevChildren).forEach(([k, v]) => deactivateRouteAndItsChildren(v, contexts.getContext(k), contexts, checks)), checks;
}
function getRouteGuards(futureNode, currNode, parentContexts, futurePath, checks = { canDeactivateChecks: [], canActivateChecks: [] }) {
  let future = futureNode.value, curr = currNode ? currNode.value : null, context3 = parentContexts ? parentContexts.getContext(futureNode.value.outlet) : null;
  if (curr && future.routeConfig === curr.routeConfig) {
    let shouldRun = shouldRunGuardsAndResolvers(curr, future, future.routeConfig.runGuardsAndResolvers);
    shouldRun ? checks.canActivateChecks.push(new CanActivate(futurePath)) : (future.data = curr.data, future._resolvedData = curr._resolvedData), future.component ? getChildRouteGuards(futureNode, currNode, context3 ? context3.children : null, futurePath, checks) : getChildRouteGuards(futureNode, currNode, parentContexts, futurePath, checks), shouldRun && context3 && context3.outlet && context3.outlet.isActivated && checks.canDeactivateChecks.push(new CanDeactivate(context3.outlet.component, curr));
  } else curr && deactivateRouteAndItsChildren(currNode, context3, parentContexts, checks), checks.canActivateChecks.push(new CanActivate(futurePath)), future.component ? getChildRouteGuards(futureNode, null, context3 ? context3.children : null, futurePath, checks) : getChildRouteGuards(futureNode, null, parentContexts, futurePath, checks);
  return checks;
}
function shouldRunGuardsAndResolvers(curr, future, mode) {
  if (typeof mode == "function") return runInInjectionContext(future._environmentInjector, () => mode(curr, future));
  switch (mode) {
    case "pathParamsChange":
      return !equalPath(curr.url, future.url);
    case "pathParamsOrQueryParamsChange":
      return !equalPath(curr.url, future.url) || !shallowEqual(curr.queryParams, future.queryParams);
    case "always":
      return true;
    case "paramsOrQueryParamsChange":
      return !equalParamsAndUrlSegments(curr, future) || !shallowEqual(curr.queryParams, future.queryParams);
    default:
      return !equalParamsAndUrlSegments(curr, future);
  }
}
function deactivateRouteAndItsChildren(route, context3, parentContexts, checks) {
  let children = nodeChildrenAsMap(route), r = route.value;
  Object.entries(children).forEach(([childName, node]) => {
    r.component ? context3 ? deactivateRouteAndItsChildren(node, context3.children.getContext(childName), context3.children, checks) : deactivateRouteAndItsChildren(node, null, null, checks) : deactivateRouteAndItsChildren(node, parentContexts ? parentContexts.getContext(childName) : null, parentContexts, checks);
  }), r.component ? context3 && context3.outlet && context3.outlet.isActivated ? checks.canDeactivateChecks.push(new CanDeactivate(context3.outlet.component, r)) : checks.canDeactivateChecks.push(new CanDeactivate(null, r)) : checks.canDeactivateChecks.push(new CanDeactivate(null, r));
}
function isFunction2(v) {
  return typeof v == "function";
}
function isBoolean(v) {
  return typeof v == "boolean";
}
function isCanLoad(guard) {
  return guard && isFunction2(guard.canLoad);
}
function isCanActivate(guard) {
  return guard && isFunction2(guard.canActivate);
}
function isCanActivateChild(guard) {
  return guard && isFunction2(guard.canActivateChild);
}
function isCanDeactivate(guard) {
  return guard && isFunction2(guard.canDeactivate);
}
function isCanMatch(guard) {
  return guard && isFunction2(guard.canMatch);
}
function isEmptyError(e) {
  return e instanceof EmptyError || e?.name === "EmptyError";
}
var INITIAL_VALUE = /* @__PURE__ */ Symbol("INITIAL_VALUE");
function prioritizedGuardValue() {
  return switchMap((obs) => combineLatest(obs.map((o) => o.pipe(take(1), startWith(INITIAL_VALUE)))).pipe(map((results) => {
    for (let result of results) if (result !== true) {
      if (result === INITIAL_VALUE) return INITIAL_VALUE;
      if (result === false || isRedirect(result)) return result;
    }
    return true;
  }), filter((item) => item !== INITIAL_VALUE), take(1)));
}
function isRedirect(val) {
  return isUrlTree(val) || val instanceof RedirectCommand;
}
function abortSignalToObservable(signal2) {
  return signal2.aborted ? of(void 0).pipe(take(1)) : new Observable((subscriber) => {
    let handler = () => {
      subscriber.next(), subscriber.complete();
    };
    return signal2.addEventListener("abort", handler), () => signal2.removeEventListener("abort", handler);
  });
}
function takeUntilAbort(signal2) {
  return takeUntil(abortSignalToObservable(signal2));
}
function checkGuards(forwardEvent) {
  return mergeMap((t) => {
    let { targetSnapshot, currentSnapshot, guards: { canActivateChecks, canDeactivateChecks } } = t;
    return canDeactivateChecks.length === 0 && canActivateChecks.length === 0 ? of(__spreadProps(__spreadValues({}, t), { guardsResult: true })) : runCanDeactivateChecks(canDeactivateChecks, targetSnapshot, currentSnapshot).pipe(mergeMap((canDeactivate) => canDeactivate && isBoolean(canDeactivate) ? runCanActivateChecks(targetSnapshot, canActivateChecks, forwardEvent) : of(canDeactivate)), map((guardsResult) => __spreadProps(__spreadValues({}, t), { guardsResult })));
  });
}
function runCanDeactivateChecks(checks, futureRSS, currRSS) {
  return from(checks).pipe(mergeMap((check) => runCanDeactivate(check.component, check.route, currRSS, futureRSS)), first((result) => result !== true, true));
}
function runCanActivateChecks(futureSnapshot, checks, forwardEvent) {
  return from(checks).pipe(concatMap((check) => concat(fireChildActivationStart(check.route.parent, forwardEvent), fireActivationStart(check.route, forwardEvent), runCanActivateChild(futureSnapshot, check.path), runCanActivate(futureSnapshot, check.route))), first((result) => result !== true, true));
}
function fireActivationStart(snapshot, forwardEvent) {
  return snapshot !== null && forwardEvent && forwardEvent(new ActivationStart(snapshot)), of(true);
}
function fireChildActivationStart(snapshot, forwardEvent) {
  return snapshot !== null && forwardEvent && forwardEvent(new ChildActivationStart(snapshot)), of(true);
}
function runCanActivate(futureRSS, futureARS) {
  let canActivate = futureARS.routeConfig ? futureARS.routeConfig.canActivate : null;
  if (!canActivate || canActivate.length === 0) return of(true);
  let canActivateObservables = canActivate.map((canActivate2) => defer(() => {
    let closestInjector = futureARS._environmentInjector, guard = getTokenOrFunctionIdentity(canActivate2, closestInjector), guardVal = isCanActivate(guard) ? guard.canActivate(futureARS, futureRSS) : runInInjectionContext(closestInjector, () => guard(futureARS, futureRSS));
    return wrapIntoObservable(guardVal).pipe(first());
  }));
  return of(canActivateObservables).pipe(prioritizedGuardValue());
}
function runCanActivateChild(futureRSS, path) {
  let futureARS = path[path.length - 1], canActivateChildGuardsMapped = path.slice(0, path.length - 1).reverse().map((p) => getCanActivateChild(p)).filter((_) => _ !== null).map((d) => defer(() => {
    let guardsMapped = d.guards.map((canActivateChild) => {
      let closestInjector = d.node._environmentInjector, guard = getTokenOrFunctionIdentity(canActivateChild, closestInjector), guardVal = isCanActivateChild(guard) ? guard.canActivateChild(futureARS, futureRSS) : runInInjectionContext(closestInjector, () => guard(futureARS, futureRSS));
      return wrapIntoObservable(guardVal).pipe(first());
    });
    return of(guardsMapped).pipe(prioritizedGuardValue());
  }));
  return of(canActivateChildGuardsMapped).pipe(prioritizedGuardValue());
}
function runCanDeactivate(component, currARS, currRSS, futureRSS) {
  let canDeactivate = currARS && currARS.routeConfig ? currARS.routeConfig.canDeactivate : null;
  if (!canDeactivate || canDeactivate.length === 0) return of(true);
  let canDeactivateObservables = canDeactivate.map((c) => {
    let closestInjector = currARS._environmentInjector, guard = getTokenOrFunctionIdentity(c, closestInjector), guardVal = isCanDeactivate(guard) ? guard.canDeactivate(component, currARS, currRSS, futureRSS) : runInInjectionContext(closestInjector, () => guard(component, currARS, currRSS, futureRSS));
    return wrapIntoObservable(guardVal).pipe(first());
  });
  return of(canDeactivateObservables).pipe(prioritizedGuardValue());
}
function runCanLoadGuards(injector, route, segments, urlSerializer, abortSignal) {
  let canLoad = route.canLoad;
  if (canLoad === void 0 || canLoad.length === 0) return of(true);
  let canLoadObservables = canLoad.map((injectionToken) => {
    let guard = getTokenOrFunctionIdentity(injectionToken, injector), guardVal = isCanLoad(guard) ? guard.canLoad(route, segments) : runInInjectionContext(injector, () => guard(route, segments)), obs$ = wrapIntoObservable(guardVal);
    return abortSignal ? obs$.pipe(takeUntilAbort(abortSignal)) : obs$;
  });
  return of(canLoadObservables).pipe(prioritizedGuardValue(), redirectIfUrlTree(urlSerializer));
}
function redirectIfUrlTree(urlSerializer) {
  return pipe(tap((result) => {
    if (typeof result != "boolean") throw redirectingNavigationError(urlSerializer, result);
  }), map((result) => result === true));
}
function runCanMatchGuards(injector, route, segments, urlSerializer, currentSnapshot, abortSignal) {
  let canMatch = route.canMatch;
  if (!canMatch || canMatch.length === 0) return of(true);
  let canMatchObservables = canMatch.map((injectionToken) => {
    let guard = getTokenOrFunctionIdentity(injectionToken, injector), guardVal = isCanMatch(guard) ? guard.canMatch(route, segments, currentSnapshot) : runInInjectionContext(injector, () => guard(route, segments, currentSnapshot));
    return wrapIntoObservable(guardVal).pipe(takeUntilAbort(abortSignal));
  });
  return of(canMatchObservables).pipe(prioritizedGuardValue(), redirectIfUrlTree(urlSerializer));
}
var NoMatch = class _NoMatch extends Error {
  segmentGroup;
  constructor(segmentGroup) {
    super(), this.segmentGroup = segmentGroup || null, Object.setPrototypeOf(this, _NoMatch.prototype);
  }
}, AbsoluteRedirect = class _AbsoluteRedirect extends Error {
  urlTree;
  constructor(urlTree) {
    super(), this.urlTree = urlTree, Object.setPrototypeOf(this, _AbsoluteRedirect.prototype);
  }
};
function namedOutletsRedirect(redirectTo) {
  throw new RuntimeError(4e3, false);
}
function canLoadFails(route) {
  throw navigationCancelingError(false, NavigationCancellationCode.GuardRejected);
}
var ApplyRedirects = class {
  urlSerializer;
  urlTree;
  constructor(urlSerializer, urlTree) {
    this.urlSerializer = urlSerializer, this.urlTree = urlTree;
  }
  async lineralizeSegments(route, urlTree) {
    let res = [], c = urlTree.root;
    for (; ; ) {
      if (res = res.concat(c.segments), c.numberOfChildren === 0) return res;
      if (c.numberOfChildren > 1 || !c.children[PRIMARY_OUTLET]) throw namedOutletsRedirect(`${route.redirectTo}`);
      c = c.children[PRIMARY_OUTLET];
    }
  }
  async applyRedirectCommands(segments, redirectTo, posParams, currentSnapshot, injector) {
    let redirect = await getRedirectResult(redirectTo, currentSnapshot, injector);
    if (redirect instanceof UrlTree) throw new AbsoluteRedirect(redirect);
    let newTree = this.applyRedirectCreateUrlTree(redirect, this.urlSerializer.parse(redirect), segments, posParams);
    if (redirect[0] === "/") throw new AbsoluteRedirect(newTree);
    return newTree;
  }
  applyRedirectCreateUrlTree(redirectTo, urlTree, segments, posParams) {
    let newRoot = this.createSegmentGroup(redirectTo, urlTree.root, segments, posParams);
    return new UrlTree(newRoot, this.createQueryParams(urlTree.queryParams, this.urlTree.queryParams), urlTree.fragment);
  }
  createQueryParams(redirectToParams, actualParams) {
    let res = {};
    return Object.entries(redirectToParams).forEach(([k, v]) => {
      if (typeof v == "string" && v[0] === ":") {
        let sourceName = v.substring(1);
        res[k] = actualParams[sourceName];
      } else res[k] = v;
    }), res;
  }
  createSegmentGroup(redirectTo, group, segments, posParams) {
    let updatedSegments = this.createSegments(redirectTo, group.segments, segments, posParams), children = /* @__PURE__ */ Object.create(null);
    return Object.entries(group.children).forEach(([name, child]) => {
      children[name] = this.createSegmentGroup(redirectTo, child, segments, posParams);
    }), new UrlSegmentGroup(updatedSegments, children);
  }
  createSegments(redirectTo, redirectToSegments, actualSegments, posParams) {
    return redirectToSegments.map((s) => s.path[0] === ":" ? this.findPosParam(redirectTo, s, posParams) : this.findOrReturn(s, actualSegments));
  }
  findPosParam(redirectTo, redirectToUrlSegment, posParams) {
    let pos = posParams[redirectToUrlSegment.path.substring(1)];
    if (!pos) throw new RuntimeError(4001, false);
    return pos;
  }
  findOrReturn(redirectToUrlSegment, actualSegments) {
    let idx = 0;
    for (let s of actualSegments) {
      if (s.path === redirectToUrlSegment.path) return actualSegments.splice(idx), s;
      idx++;
    }
    return redirectToUrlSegment;
  }
};
function getRedirectResult(redirectTo, currentSnapshot, injector) {
  if (typeof redirectTo == "string") return Promise.resolve(redirectTo);
  let redirectToFn = redirectTo;
  return firstValueFrom(wrapIntoObservable(runInInjectionContext(injector, () => redirectToFn(currentSnapshot))));
}
function getOrCreateRouteInjectorIfNeeded(route, currentInjector) {
  return route.providers && !route._injector && (route._injector = createEnvironmentInjector(route.providers, currentInjector, `Route: ${route.path}`)), route._injector ?? currentInjector;
}
function getOutlet(route) {
  return route.outlet || PRIMARY_OUTLET;
}
function sortByMatchingOutlets(routes2, outletName) {
  let sortedConfig = routes2.filter((r) => getOutlet(r) === outletName);
  return sortedConfig.push(...routes2.filter((r) => getOutlet(r) !== outletName)), sortedConfig;
}
var noMatch = { matched: false, consumedSegments: [], remainingSegments: [], parameters: {}, positionalParamSegments: {} };
function createPreMatchRouteSnapshot(snapshot) {
  return { routeConfig: snapshot.routeConfig, url: snapshot.url, params: snapshot.params, queryParams: snapshot.queryParams, fragment: snapshot.fragment, data: snapshot.data, outlet: snapshot.outlet, title: snapshot.title, paramMap: snapshot.paramMap, queryParamMap: snapshot.queryParamMap };
}
function matchWithChecks(segmentGroup, route, segments, injector, urlSerializer, createSnapshot, abortSignal) {
  let result = match(segmentGroup, route, segments);
  if (!result.matched) return of(result);
  let currentSnapshot = createPreMatchRouteSnapshot(createSnapshot(result));
  return injector = getOrCreateRouteInjectorIfNeeded(route, injector), runCanMatchGuards(injector, route, segments, urlSerializer, currentSnapshot, abortSignal).pipe(map((v) => v === true ? result : __spreadValues({}, noMatch)));
}
function match(segmentGroup, route, segments) {
  if (route.path === "") return route.pathMatch === "full" && (segmentGroup.hasChildren() || segments.length > 0) ? __spreadValues({}, noMatch) : { matched: true, consumedSegments: [], remainingSegments: segments, parameters: {}, positionalParamSegments: {} };
  let res = (route.matcher || defaultUrlMatcher)(segments, segmentGroup, route);
  if (!res) return __spreadValues({}, noMatch);
  let posParams = {};
  Object.entries(res.posParams ?? {}).forEach(([k, v]) => {
    posParams[k] = v.path;
  });
  let parameters = res.consumed.length > 0 ? __spreadValues(__spreadValues({}, posParams), res.consumed[res.consumed.length - 1].parameters) : posParams;
  return { matched: true, consumedSegments: res.consumed, remainingSegments: segments.slice(res.consumed.length), parameters, positionalParamSegments: res.posParams ?? {} };
}
function split(segmentGroup, consumedSegments, slicedSegments, config2, outlet) {
  return slicedSegments.length > 0 && containsEmptyPathMatchesWithNamedOutlets(segmentGroup, slicedSegments, config2, outlet) ? { segmentGroup: new UrlSegmentGroup(consumedSegments, createChildrenForEmptyPaths(config2, new UrlSegmentGroup(slicedSegments, segmentGroup.children))), slicedSegments: [] } : slicedSegments.length === 0 && containsEmptyPathMatches(segmentGroup, slicedSegments, config2) ? { segmentGroup: new UrlSegmentGroup(segmentGroup.segments, addEmptyPathsToChildrenIfNeeded(segmentGroup, slicedSegments, config2, segmentGroup.children)), slicedSegments } : { segmentGroup: new UrlSegmentGroup(segmentGroup.segments, segmentGroup.children), slicedSegments };
}
function addEmptyPathsToChildrenIfNeeded(segmentGroup, slicedSegments, routes2, children) {
  let res = {};
  for (let r of routes2) if (emptyPathMatch(segmentGroup, slicedSegments, r) && !children[getOutlet(r)]) {
    let s = new UrlSegmentGroup([], {});
    res[getOutlet(r)] = s;
  }
  return __spreadValues(__spreadValues({}, children), res);
}
function createChildrenForEmptyPaths(routes2, primarySegment) {
  let res = {};
  res[PRIMARY_OUTLET] = primarySegment;
  for (let r of routes2) if (r.path === "" && getOutlet(r) !== PRIMARY_OUTLET) {
    let s = new UrlSegmentGroup([], {});
    res[getOutlet(r)] = s;
  }
  return res;
}
function containsEmptyPathMatchesWithNamedOutlets(segmentGroup, slicedSegments, routes2, outlet) {
  return routes2.some((r) => !emptyPathMatch(segmentGroup, slicedSegments, r) || !(getOutlet(r) !== PRIMARY_OUTLET) ? false : !(outlet !== void 0 && getOutlet(r) === outlet));
}
function containsEmptyPathMatches(segmentGroup, slicedSegments, routes2) {
  return routes2.some((r) => emptyPathMatch(segmentGroup, slicedSegments, r));
}
function emptyPathMatch(segmentGroup, slicedSegments, r) {
  return (segmentGroup.hasChildren() || slicedSegments.length > 0) && r.pathMatch === "full" ? false : r.path === "";
}
function noLeftoversInUrl(segmentGroup, segments, outlet) {
  return segments.length === 0 && !segmentGroup.children[outlet];
}
var NoLeftoversInUrl = class {
};
async function recognize$1(injector, configLoader, rootComponentType, config2, urlTree, urlSerializer, paramsInheritanceStrategy, abortSignal) {
  return new Recognizer(injector, configLoader, rootComponentType, config2, urlTree, paramsInheritanceStrategy, urlSerializer, abortSignal).recognize();
}
var MAX_ALLOWED_REDIRECTS = 31, Recognizer = class {
  injector;
  configLoader;
  rootComponentType;
  config;
  urlTree;
  paramsInheritanceStrategy;
  urlSerializer;
  abortSignal;
  applyRedirects;
  absoluteRedirectCount = 0;
  allowRedirects = true;
  constructor(injector, configLoader, rootComponentType, config2, urlTree, paramsInheritanceStrategy, urlSerializer, abortSignal) {
    this.injector = injector, this.configLoader = configLoader, this.rootComponentType = rootComponentType, this.config = config2, this.urlTree = urlTree, this.paramsInheritanceStrategy = paramsInheritanceStrategy, this.urlSerializer = urlSerializer, this.abortSignal = abortSignal, this.applyRedirects = new ApplyRedirects(this.urlSerializer, this.urlTree);
  }
  noMatchError(e) {
    return new RuntimeError(4002, `'${e.segmentGroup}'`);
  }
  async recognize() {
    let rootSegmentGroup = split(this.urlTree.root, [], [], this.config).segmentGroup, { children, rootSnapshot } = await this.match(rootSegmentGroup), rootNode = new TreeNode(rootSnapshot, children), routeState = new RouterStateSnapshot("", rootNode), tree2 = createUrlTreeFromSnapshot(rootSnapshot, [], this.urlTree.queryParams, this.urlTree.fragment);
    return tree2.queryParams = this.urlTree.queryParams, routeState.url = this.urlSerializer.serialize(tree2), { state: routeState, tree: tree2 };
  }
  async match(rootSegmentGroup) {
    let rootSnapshot = new ActivatedRouteSnapshot([], Object.freeze({}), Object.freeze(__spreadValues({}, this.urlTree.queryParams)), this.urlTree.fragment, Object.freeze({}), PRIMARY_OUTLET, this.rootComponentType, null, {}, this.injector);
    try {
      return { children: await this.processSegmentGroup(this.injector, this.config, rootSegmentGroup, PRIMARY_OUTLET, rootSnapshot), rootSnapshot };
    } catch (e) {
      if (e instanceof AbsoluteRedirect) return this.urlTree = e.urlTree, this.match(e.urlTree.root);
      throw e instanceof NoMatch ? this.noMatchError(e) : e;
    }
  }
  async processSegmentGroup(injector, config2, segmentGroup, outlet, parentRoute) {
    if (segmentGroup.segments.length === 0 && segmentGroup.hasChildren()) return this.processChildren(injector, config2, segmentGroup, parentRoute);
    let child = await this.processSegment(injector, config2, segmentGroup, segmentGroup.segments, outlet, true, parentRoute);
    return child instanceof TreeNode ? [child] : [];
  }
  async processChildren(injector, config2, segmentGroup, parentRoute) {
    let childOutlets = [];
    for (let child of Object.keys(segmentGroup.children)) child === "primary" ? childOutlets.unshift(child) : childOutlets.push(child);
    let children = [];
    for (let childOutlet of childOutlets) {
      let child = segmentGroup.children[childOutlet], sortedConfig = sortByMatchingOutlets(config2, childOutlet), outletChildren = await this.processSegmentGroup(injector, sortedConfig, child, childOutlet, parentRoute);
      children.push(...outletChildren);
    }
    let mergedChildren = mergeEmptyPathMatches(children);
    return sortActivatedRouteSnapshots(mergedChildren), mergedChildren;
  }
  async processSegment(injector, routes2, segmentGroup, segments, outlet, allowRedirects, parentRoute) {
    for (let r of routes2) try {
      return await this.processSegmentAgainstRoute(r._injector ?? injector, routes2, r, segmentGroup, segments, outlet, allowRedirects, parentRoute);
    } catch (e) {
      if (e instanceof NoMatch || isEmptyError(e)) continue;
      throw e;
    }
    if (noLeftoversInUrl(segmentGroup, segments, outlet)) return new NoLeftoversInUrl();
    throw new NoMatch(segmentGroup);
  }
  async processSegmentAgainstRoute(injector, routes2, route, rawSegment, segments, outlet, allowRedirects, parentRoute) {
    if (getOutlet(route) !== outlet && (outlet === PRIMARY_OUTLET || !emptyPathMatch(rawSegment, segments, route))) throw new NoMatch(rawSegment);
    if (route.redirectTo === void 0) return this.matchSegmentAgainstRoute(injector, rawSegment, route, segments, outlet, parentRoute);
    if (this.allowRedirects && allowRedirects) return this.expandSegmentAgainstRouteUsingRedirect(injector, rawSegment, routes2, route, segments, outlet, parentRoute);
    throw new NoMatch(rawSegment);
  }
  async expandSegmentAgainstRouteUsingRedirect(injector, segmentGroup, routes2, route, segments, outlet, parentRoute) {
    let { matched, parameters, consumedSegments, positionalParamSegments, remainingSegments } = match(segmentGroup, route, segments);
    if (!matched) throw new NoMatch(segmentGroup);
    typeof route.redirectTo == "string" && route.redirectTo[0] === "/" && (this.absoluteRedirectCount++, this.absoluteRedirectCount > MAX_ALLOWED_REDIRECTS && (this.allowRedirects = false));
    let currentSnapshot = this.createSnapshot(injector, route, segments, parameters, parentRoute);
    if (this.abortSignal.aborted) throw new Error(this.abortSignal.reason);
    let newTree = await this.applyRedirects.applyRedirectCommands(consumedSegments, route.redirectTo, positionalParamSegments, createPreMatchRouteSnapshot(currentSnapshot), injector), newSegments = await this.applyRedirects.lineralizeSegments(route, newTree);
    return this.processSegment(injector, routes2, segmentGroup, newSegments.concat(remainingSegments), outlet, false, parentRoute);
  }
  createSnapshot(injector, route, segments, parameters, parentRoute) {
    let snapshot = new ActivatedRouteSnapshot(segments, parameters, Object.freeze(__spreadValues({}, this.urlTree.queryParams)), this.urlTree.fragment, getData(route), getOutlet(route), route.component ?? route._loadedComponent ?? null, route, getResolve(route), injector), inherited = getInherited(snapshot, parentRoute, this.paramsInheritanceStrategy);
    return snapshot.params = Object.freeze(inherited.params), snapshot.data = Object.freeze(inherited.data), snapshot;
  }
  async matchSegmentAgainstRoute(injector, rawSegment, route, segments, outlet, parentRoute) {
    if (this.abortSignal.aborted) throw new Error(this.abortSignal.reason);
    let createSnapshot = (result2) => this.createSnapshot(injector, route, result2.consumedSegments, result2.parameters, parentRoute), result = await firstValueFrom(matchWithChecks(rawSegment, route, segments, injector, this.urlSerializer, createSnapshot, this.abortSignal));
    if (route.path === "**" && (rawSegment.children = {}), !result?.matched) throw new NoMatch(rawSegment);
    injector = route._injector ?? injector;
    let { routes: childConfig } = await this.getChildConfig(injector, route, segments), childInjector = route._loadedInjector ?? injector, { parameters, consumedSegments, remainingSegments } = result, snapshot = this.createSnapshot(injector, route, consumedSegments, parameters, parentRoute), { segmentGroup, slicedSegments } = split(rawSegment, consumedSegments, remainingSegments, childConfig, outlet);
    if (slicedSegments.length === 0 && segmentGroup.hasChildren()) {
      let children = await this.processChildren(childInjector, childConfig, segmentGroup, snapshot);
      return new TreeNode(snapshot, children);
    }
    if (childConfig.length === 0 && slicedSegments.length === 0) return new TreeNode(snapshot, []);
    let matchedOnOutlet = getOutlet(route) === outlet, child = await this.processSegment(childInjector, childConfig, segmentGroup, slicedSegments, matchedOnOutlet ? PRIMARY_OUTLET : outlet, true, snapshot);
    return new TreeNode(snapshot, child instanceof TreeNode ? [child] : []);
  }
  async getChildConfig(injector, route, segments) {
    if (route.children) return { routes: route.children, injector };
    if (route.loadChildren) {
      if (route._loadedRoutes !== void 0) {
        let ngModuleFactory = route._loadedNgModuleFactory;
        return ngModuleFactory && !route._loadedInjector && (route._loadedInjector = ngModuleFactory.create(injector).injector), { routes: route._loadedRoutes, injector: route._loadedInjector };
      }
      if (this.abortSignal.aborted) throw new Error(this.abortSignal.reason);
      if (await firstValueFrom(runCanLoadGuards(injector, route, segments, this.urlSerializer, this.abortSignal))) {
        let cfg = await this.configLoader.loadChildren(injector, route);
        return route._loadedRoutes = cfg.routes, route._loadedInjector = cfg.injector, route._loadedNgModuleFactory = cfg.factory, cfg;
      }
      throw canLoadFails(route);
    }
    return { routes: [], injector };
  }
};
function sortActivatedRouteSnapshots(nodes) {
  nodes.sort((a, b) => a.value.outlet === PRIMARY_OUTLET ? -1 : b.value.outlet === PRIMARY_OUTLET ? 1 : a.value.outlet.localeCompare(b.value.outlet));
}
function hasEmptyPathConfig(node) {
  let config2 = node.value.routeConfig;
  return config2 && config2.path === "";
}
function mergeEmptyPathMatches(nodes) {
  let result = [], mergedNodes = /* @__PURE__ */ new Set();
  for (let node of nodes) {
    if (!hasEmptyPathConfig(node)) {
      result.push(node);
      continue;
    }
    let duplicateEmptyPathNode = result.find((resultNode) => node.value.routeConfig === resultNode.value.routeConfig);
    duplicateEmptyPathNode !== void 0 ? (duplicateEmptyPathNode.children.push(...node.children), mergedNodes.add(duplicateEmptyPathNode)) : result.push(node);
  }
  for (let mergedNode of mergedNodes) {
    let mergedChildren = mergeEmptyPathMatches(mergedNode.children);
    result.push(new TreeNode(mergedNode.value, mergedChildren));
  }
  return result.filter((n) => !mergedNodes.has(n));
}
function getData(route) {
  return route.data || {};
}
function getResolve(route) {
  return route.resolve || {};
}
function recognize(injector, configLoader, rootComponentType, config2, serializer, paramsInheritanceStrategy, abortSignal) {
  return mergeMap(async (t) => {
    let { state: targetSnapshot, tree: urlAfterRedirects } = await recognize$1(injector, configLoader, rootComponentType, config2, t.extractedUrl, serializer, paramsInheritanceStrategy, abortSignal);
    return __spreadProps(__spreadValues({}, t), { targetSnapshot, urlAfterRedirects });
  });
}
function resolveData(paramsInheritanceStrategy) {
  return mergeMap((t) => {
    let { targetSnapshot, guards: { canActivateChecks } } = t;
    if (!canActivateChecks.length) return of(t);
    let routesWithResolversToRun = new Set(canActivateChecks.map((check) => check.route)), routesNeedingDataUpdates = /* @__PURE__ */ new Set();
    for (let route of routesWithResolversToRun) if (!routesNeedingDataUpdates.has(route)) for (let newRoute of flattenRouteTree(route)) routesNeedingDataUpdates.add(newRoute);
    let routesProcessed = 0;
    return from(routesNeedingDataUpdates).pipe(concatMap((route) => routesWithResolversToRun.has(route) ? runResolve(route, targetSnapshot, paramsInheritanceStrategy) : (route.data = getInherited(route, route.parent, paramsInheritanceStrategy).resolve, of(void 0))), tap(() => routesProcessed++), takeLast(1), mergeMap((_) => routesProcessed === routesNeedingDataUpdates.size ? of(t) : EMPTY));
  });
}
function flattenRouteTree(route) {
  let descendants = route.children.map((child) => flattenRouteTree(child)).flat();
  return [route, ...descendants];
}
function runResolve(futureARS, futureRSS, paramsInheritanceStrategy) {
  let config2 = futureARS.routeConfig, resolve = futureARS._resolve;
  return config2?.title !== void 0 && !hasStaticTitle(config2) && (resolve[RouteTitleKey] = config2.title), defer(() => (futureARS.data = getInherited(futureARS, futureARS.parent, paramsInheritanceStrategy).resolve, resolveNode(resolve, futureARS, futureRSS).pipe(map((resolvedData) => (futureARS._resolvedData = resolvedData, futureARS.data = __spreadValues(__spreadValues({}, futureARS.data), resolvedData), null)))));
}
function resolveNode(resolve, futureARS, futureRSS) {
  let keys = getDataKeys(resolve);
  if (keys.length === 0) return of({});
  let data = {};
  return from(keys).pipe(mergeMap((key) => getResolver(resolve[key], futureARS, futureRSS).pipe(first(), tap((value) => {
    if (value instanceof RedirectCommand) throw redirectingNavigationError(new DefaultUrlSerializer(), value);
    data[key] = value;
  }))), takeLast(1), map(() => data), catchError((e) => isEmptyError(e) ? EMPTY : throwError(e)));
}
function getResolver(injectionToken, futureARS, futureRSS) {
  let closestInjector = futureARS._environmentInjector, resolver = getTokenOrFunctionIdentity(injectionToken, closestInjector), resolverValue = resolver.resolve ? resolver.resolve(futureARS, futureRSS) : runInInjectionContext(closestInjector, () => resolver(futureARS, futureRSS));
  return wrapIntoObservable(resolverValue);
}
var ROUTER_RESOURCES_FEATURE = new InjectionToken("");
function switchTap(next) {
  return switchMap((v) => {
    let nextResult = next(v);
    return nextResult ? from(nextResult).pipe(map(() => v)) : of(v);
  });
}
var TitleStrategy = (() => {
  class TitleStrategy2 {
    buildTitle(snapshot) {
      let pageTitle, route = snapshot.root;
      for (; route !== void 0; ) pageTitle = this.getResolvedTitleForRoute(route) ?? pageTitle, route = route.children.find((child) => child.outlet === PRIMARY_OUTLET);
      return pageTitle;
    }
    getResolvedTitleForRoute(snapshot) {
      return snapshot.data[RouteTitleKey];
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || TitleStrategy2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: TitleStrategy2, factory: () => inject2(DefaultTitleStrategy) });
  }
  return TitleStrategy2;
})(), DefaultTitleStrategy = (() => {
  class DefaultTitleStrategy2 extends TitleStrategy {
    title;
    constructor(title) {
      super(), this.title = title;
    }
    updateTitle(snapshot) {
      let title = this.buildTitle(snapshot);
      title !== void 0 && this.title.setTitle(title);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || DefaultTitleStrategy2)(\u0275\u0275inject(Title));
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: DefaultTitleStrategy2, factory: DefaultTitleStrategy2.\u0275fac, providedIn: "root" });
  }
  return DefaultTitleStrategy2;
})(), ROUTER_CONFIGURATION = new InjectionToken("", { factory: () => ({}) }), ROUTES = new InjectionToken(""), RouterConfigLoader = (() => {
  class RouterConfigLoader2 {
    componentLoaders = /* @__PURE__ */ new WeakMap();
    childrenLoaders = /* @__PURE__ */ new WeakMap();
    onLoadStartListener;
    onLoadEndListener;
    compiler = inject2(Compiler);
    async loadComponent(injector, route) {
      if (this.componentLoaders.get(route)) return this.componentLoaders.get(route);
      if (route._loadedComponent) return Promise.resolve(route._loadedComponent);
      this.onLoadStartListener && this.onLoadStartListener(route);
      let loader = (async () => {
        try {
          let loaded = await wrapIntoPromise(runInInjectionContext(injector, () => route.loadComponent())), component = await maybeResolveResources(maybeUnwrapDefaultExport(loaded));
          return this.onLoadEndListener && this.onLoadEndListener(route), route._loadedComponent = component, component;
        } finally {
          this.componentLoaders.delete(route);
        }
      })();
      return this.componentLoaders.set(route, loader), loader;
    }
    loadChildren(parentInjector, route) {
      if (this.childrenLoaders.get(route)) return this.childrenLoaders.get(route);
      if (route._loadedRoutes) return Promise.resolve({ routes: route._loadedRoutes, injector: route._loadedInjector });
      this.onLoadStartListener && this.onLoadStartListener(route);
      let loader = (async () => {
        try {
          let result = await loadChildren(route, this.compiler, parentInjector, this.onLoadEndListener);
          return route._loadedRoutes = result.routes, route._loadedInjector = result.injector, route._loadedNgModuleFactory = result.factory, result;
        } finally {
          this.childrenLoaders.delete(route);
        }
      })();
      return this.childrenLoaders.set(route, loader), loader;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || RouterConfigLoader2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: RouterConfigLoader2, factory: RouterConfigLoader2.\u0275fac });
  }
  return RouterConfigLoader2;
})();
async function loadChildren(route, compiler, parentInjector, onLoadEndListener) {
  let loaded = await wrapIntoPromise(runInInjectionContext(parentInjector, () => route.loadChildren())), t = await maybeResolveResources(maybeUnwrapDefaultExport(loaded)), factoryOrRoutes;
  t instanceof NgModuleFactory$1 || Array.isArray(t) ? factoryOrRoutes = t : factoryOrRoutes = await compiler.compileModuleAsync(t), onLoadEndListener && onLoadEndListener(route);
  let injector, rawRoutes, requireStandaloneComponents = false, factory;
  return Array.isArray(factoryOrRoutes) ? (rawRoutes = factoryOrRoutes, requireStandaloneComponents = true) : (injector = factoryOrRoutes.create(parentInjector).injector, factory = factoryOrRoutes, rawRoutes = injector.get(ROUTES, [], { optional: true, self: true }).flat()), { routes: rawRoutes.map(standardizeConfig), injector, factory };
}
async function maybeResolveResources(value) {
  return value;
}
var UrlHandlingStrategy = (() => {
  class UrlHandlingStrategy2 {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || UrlHandlingStrategy2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: UrlHandlingStrategy2, factory: () => inject2(DefaultUrlHandlingStrategy) });
  }
  return UrlHandlingStrategy2;
})(), DefaultUrlHandlingStrategy = (() => {
  class DefaultUrlHandlingStrategy2 {
    shouldProcessUrl(url) {
      return true;
    }
    extract(url) {
      return url;
    }
    merge(newUrlPart, wholeUrl) {
      return newUrlPart;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || DefaultUrlHandlingStrategy2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: DefaultUrlHandlingStrategy2, factory: DefaultUrlHandlingStrategy2.\u0275fac });
  }
  return DefaultUrlHandlingStrategy2;
})(), CREATE_VIEW_TRANSITION = new InjectionToken("");
var noop3 = () => {
}, NAVIGATION_ERROR_HANDLER = new InjectionToken(""), NavigationTransitions = (() => {
  class NavigationTransitions2 {
    currentNavigation = signal(null, { equal: () => false });
    currentTransition = null;
    lastSuccessfulNavigation = signal(null);
    events = new Subject();
    transitionAbortWithErrorSubject = new Subject();
    configLoader = inject2(RouterConfigLoader);
    environmentInjector = inject2(EnvironmentInjector);
    destroyRef = inject2(DestroyRef);
    urlSerializer = inject2(UrlSerializer);
    rootContexts = inject2(ChildrenOutletContexts);
    location = inject2(Location);
    inputBindingEnabled = inject2(INPUT_BINDER, { optional: true }) !== null;
    titleStrategy = inject2(TitleStrategy);
    options = inject2(ROUTER_CONFIGURATION, { optional: true }) || {};
    paramsInheritanceStrategy = this.options.paramsInheritanceStrategy || DEFAULT_PARAMS_INHERITANCE_STRATEGY;
    urlHandlingStrategy = inject2(UrlHandlingStrategy);
    createViewTransition = inject2(CREATE_VIEW_TRANSITION, { optional: true });
    navigationErrorHandler = inject2(NAVIGATION_ERROR_HANDLER, { optional: true });
    routerResourcesFeature = inject2(ROUTER_RESOURCES_FEATURE, { optional: true });
    navigationId = 0;
    get hasRequestedNavigation() {
      return this.navigationId !== 0;
    }
    transitions;
    afterPreactivation = () => of(void 0);
    rootComponentType = null;
    destroyed = false;
    constructor() {
      let onLoadStart = (r) => this.events.next(new RouteConfigLoadStart(r)), onLoadEnd = (r) => this.events.next(new RouteConfigLoadEnd(r));
      this.configLoader.onLoadEndListener = onLoadEnd, this.configLoader.onLoadStartListener = onLoadStart, this.destroyRef.onDestroy(() => {
        this.destroyed = true;
      });
    }
    complete() {
      this.transitions?.complete();
    }
    handleNavigationRequest(request) {
      let id = ++this.navigationId;
      untracked2(() => {
        this.transitions?.next(__spreadProps(__spreadValues({}, request), { extractedUrl: this.urlHandlingStrategy.extract(request.rawUrl), targetSnapshot: null, targetRouterState: null, guards: { canActivateChecks: [], canDeactivateChecks: [] }, guardsResult: null, id, routesRecognizeHandler: {}, beforeActivateHandler: {} }));
      });
    }
    setupNavigations(router) {
      return this.transitions = new BehaviorSubject(null), this.transitions.pipe(filter((t) => t !== null), switchMap((overallTransitionState) => {
        let abortable = true, completedOrAborted = false, abortController = new AbortController(), shouldContinueNavigation = () => !completedOrAborted && this.currentTransition?.id === overallTransitionState.id;
        return of(overallTransitionState).pipe(switchMap((t) => {
          if (this.navigationId > overallTransitionState.id) return this.cancelNavigationTransition(overallTransitionState, "", NavigationCancellationCode.SupersededByNewNavigation), EMPTY;
          this.currentTransition = overallTransitionState;
          let lastSuccessfulNavigation = this.lastSuccessfulNavigation();
          this.currentNavigation.set({ id: t.id, initialUrl: t.rawUrl, extractedUrl: t.extractedUrl, targetBrowserUrl: typeof t.extras.browserUrl == "string" ? this.urlSerializer.parse(t.extras.browserUrl) : t.extras.browserUrl, trigger: t.source, extras: t.extras, previousNavigation: lastSuccessfulNavigation ? __spreadProps(__spreadValues({}, lastSuccessfulNavigation), { previousNavigation: null }) : null, abort: () => abortController.abort(), routesRecognizeHandler: t.routesRecognizeHandler, beforeActivateHandler: t.beforeActivateHandler });
          let urlTransition = !router.navigated || this.isUpdatingInternalState() || this.isUpdatedBrowserUrl(), onSameUrlNavigation = t.extras.onSameUrlNavigation ?? router.onSameUrlNavigation;
          if (!urlTransition && onSameUrlNavigation !== "reload") return this.events.next(new NavigationSkipped(t.id, this.urlSerializer.serialize(t.rawUrl), "", NavigationSkippedCode.IgnoredSameUrlNavigation)), t.resolve(false), EMPTY;
          if (this.urlHandlingStrategy.shouldProcessUrl(t.rawUrl)) return of(t).pipe(switchMap((t2) => (this.events.next(new NavigationStart(t2.id, this.urlSerializer.serialize(t2.extractedUrl), t2.source, t2.restoredState)), t2.id !== this.navigationId ? EMPTY : Promise.resolve(t2))), recognize(this.environmentInjector, this.configLoader, this.rootComponentType, router.config, this.urlSerializer, this.paramsInheritanceStrategy, abortController.signal), tap((t2) => {
            overallTransitionState.targetSnapshot = t2.targetSnapshot, overallTransitionState.urlAfterRedirects = t2.urlAfterRedirects, this.currentNavigation.update((nav) => (nav.finalUrl = t2.urlAfterRedirects, nav)), this.events.next(new BeforeRoutesRecognized());
          }), switchMap((value) => from(overallTransitionState.routesRecognizeHandler.deferredHandle ?? of(void 0)).pipe(map(() => value))), tap(() => {
            let routesRecognized = new RoutesRecognized(t.id, this.urlSerializer.serialize(t.extractedUrl), this.urlSerializer.serialize(t.urlAfterRedirects), t.targetSnapshot);
            this.events.next(routesRecognized);
          }));
          if (urlTransition && this.urlHandlingStrategy.shouldProcessUrl(t.currentRawUrl)) {
            let { id, extractedUrl, source, restoredState, extras } = t, navStart = new NavigationStart(id, this.urlSerializer.serialize(extractedUrl), source, restoredState);
            this.events.next(navStart);
            let targetSnapshot = createEmptyState(this.rootComponentType, this.environmentInjector).snapshot;
            return this.currentTransition = overallTransitionState = __spreadProps(__spreadValues({}, t), { targetSnapshot, urlAfterRedirects: extractedUrl, extras: __spreadProps(__spreadValues({}, extras), { skipLocationChange: false, replaceUrl: false }) }), this.currentNavigation.update((nav) => (nav.finalUrl = extractedUrl, nav)), of(overallTransitionState);
          } else return this.events.next(new NavigationSkipped(t.id, this.urlSerializer.serialize(t.extractedUrl), "", NavigationSkippedCode.IgnoredByUrlHandlingStrategy)), t.resolve(false), EMPTY;
        }), map((t) => {
          let guardsStart = new GuardsCheckStart(t.id, this.urlSerializer.serialize(t.extractedUrl), this.urlSerializer.serialize(t.urlAfterRedirects), t.targetSnapshot);
          return this.events.next(guardsStart), this.currentTransition = overallTransitionState = __spreadProps(__spreadValues({}, t), { guards: getAllRouteGuards(t.targetSnapshot, t.currentSnapshot, this.rootContexts) }), overallTransitionState;
        }), checkGuards((evt) => this.events.next(evt)), switchMap((t) => {
          if (overallTransitionState.guardsResult = t.guardsResult, t.guardsResult && typeof t.guardsResult != "boolean") throw redirectingNavigationError(this.urlSerializer, t.guardsResult);
          let guardsEnd = new GuardsCheckEnd(t.id, this.urlSerializer.serialize(t.extractedUrl), this.urlSerializer.serialize(t.urlAfterRedirects), t.targetSnapshot, !!t.guardsResult);
          if (this.events.next(guardsEnd), !shouldContinueNavigation()) return EMPTY;
          if (!t.guardsResult) return this.cancelNavigationTransition(t, "", NavigationCancellationCode.GuardRejected), EMPTY;
          if (t.guards.canActivateChecks.length === 0) return of(t);
          let resolveStart = new ResolveStart(t.id, this.urlSerializer.serialize(t.extractedUrl), this.urlSerializer.serialize(t.urlAfterRedirects), t.targetSnapshot);
          if (this.events.next(resolveStart), !shouldContinueNavigation()) return EMPTY;
          let dataResolved = false;
          return of(t).pipe(resolveData(this.paramsInheritanceStrategy), tap({ next: () => {
            dataResolved = true;
            let resolveEnd = new ResolveEnd(t.id, this.urlSerializer.serialize(t.extractedUrl), this.urlSerializer.serialize(t.urlAfterRedirects), t.targetSnapshot);
            this.events.next(resolveEnd);
          }, complete: () => {
            dataResolved || this.cancelNavigationTransition(t, "", NavigationCancellationCode.NoDataFromResolver);
          } }));
        }), switchTap((t) => {
          let loadComponents = (route) => {
            let loaders2 = [];
            if (route.routeConfig?._loadedComponent) route.component = route.routeConfig?._loadedComponent;
            else if (route.routeConfig?.loadComponent) {
              let injector = route._environmentInjector;
              loaders2.push(this.configLoader.loadComponent(injector, route.routeConfig).then((loadedComponent) => {
                route.component = loadedComponent;
              }));
            }
            for (let child of route.children) loaders2.push(...loadComponents(child));
            return loaders2;
          }, loaders = loadComponents(t.targetSnapshot.root);
          return loaders.length === 0 ? of(t) : from(Promise.all(loaders).then(() => t));
        }), switchMap((t) => {
          let { newlyCreatedRoutes, state } = createRouterState(router.routeReuseStrategy, t.targetSnapshot, t.currentRouterState);
          return this.currentTransition = overallTransitionState = t = __spreadProps(__spreadValues({}, t), { targetRouterState: state, newlyCreatedRoutes }), this.currentNavigation.update((nav) => (nav.targetRouterState = state, nav)), of(t);
        }), this.routerResourcesFeature?.setupAndRunResources(abortController.signal) ?? ((t) => t), switchTap(() => this.afterPreactivation()), switchMap(() => {
          let { currentSnapshot, targetSnapshot } = overallTransitionState, viewTransitionStarted = this.createViewTransition?.(this.environmentInjector, currentSnapshot.root, targetSnapshot.root, overallTransitionState.hasUAVisualTransition);
          return viewTransitionStarted ? from(viewTransitionStarted).pipe(map(() => overallTransitionState)) : of(overallTransitionState);
        }), take(1), switchMap((t) => {
          abortable = false, this.events.next(new BeforeActivateRoutes());
          let deferred = overallTransitionState.beforeActivateHandler.deferredHandle;
          return deferred ? from(deferred.then(() => t)) : of(t);
        }), tap((t) => {
          new ActivateRoutes(router.routeReuseStrategy, overallTransitionState.targetRouterState, overallTransitionState.currentRouterState, (evt) => this.events.next(evt), this.inputBindingEnabled).activate(this.rootContexts), t.newlyCreatedRoutes?.clear(), shouldContinueNavigation() && (resetPendingRoutes(t.targetRouterState), completedOrAborted = true, this.currentNavigation.update((nav) => (nav.abort = noop3, nav)), this.lastSuccessfulNavigation.set(untracked2(this.currentNavigation)), this.events.next(new NavigationEnd(t.id, this.urlSerializer.serialize(t.extractedUrl), this.urlSerializer.serialize(t.urlAfterRedirects))), this.titleStrategy?.updateTitle(t.targetRouterState.snapshot), t.resolve(true));
        }), takeUntil(abortSignalToObservable(abortController.signal).pipe(filter(() => !completedOrAborted && abortable), tap(() => {
          this.cancelNavigationTransition(overallTransitionState, abortController.signal.reason + "", NavigationCancellationCode.Aborted);
        }))), tap({ complete: () => {
          completedOrAborted = true;
        } }), takeUntil(this.transitionAbortWithErrorSubject.pipe(tap((err) => {
          throw err;
        }))), finalize(() => {
          abortController.abort(), completedOrAborted || this.cancelNavigationTransition(overallTransitionState, "", NavigationCancellationCode.SupersededByNewNavigation), this.currentTransition?.id === overallTransitionState.id && (this.currentNavigation.set(null), this.currentTransition = null);
        }), catchError((e) => {
          if (completedOrAborted = true, rollbackState(overallTransitionState), this.destroyed) return overallTransitionState.resolve(false), EMPTY;
          if (e instanceof RedirectCommand && (e = redirectingNavigationError(this.urlSerializer, e)), isNavigationCancelingError(e)) this.events.next(new NavigationCancel(overallTransitionState.id, this.urlSerializer.serialize(overallTransitionState.extractedUrl), e.message, e.cancellationCode)), isRedirectingNavigationCancelingError(e) ? this.events.next(new RedirectRequest(e.url, e.navigationBehaviorOptions)) : overallTransitionState.resolve(false);
          else {
            let navigationError = new NavigationError(overallTransitionState.id, this.urlSerializer.serialize(overallTransitionState.extractedUrl), e, overallTransitionState.targetSnapshot ?? void 0);
            try {
              let navigationErrorHandlerResult = runInInjectionContext(this.environmentInjector, () => this.navigationErrorHandler?.(navigationError));
              if (navigationErrorHandlerResult instanceof RedirectCommand) {
                let { message, cancellationCode } = redirectingNavigationError(this.urlSerializer, navigationErrorHandlerResult);
                this.events.next(new NavigationCancel(overallTransitionState.id, this.urlSerializer.serialize(overallTransitionState.extractedUrl), message, cancellationCode)), this.events.next(new RedirectRequest(navigationErrorHandlerResult.redirectTo, navigationErrorHandlerResult.navigationBehaviorOptions));
              } else throw this.events.next(navigationError), e;
            } catch (ee) {
              this.options.resolveNavigationPromiseOnError ? overallTransitionState.resolve(false) : overallTransitionState.reject(ee);
            }
          }
          return EMPTY;
        }));
      }));
    }
    cancelNavigationTransition(t, reason, code) {
      rollbackState(t);
      let navCancel = new NavigationCancel(t.id, this.urlSerializer.serialize(t.extractedUrl), reason, code);
      this.events.next(navCancel), t.resolve(false);
    }
    isUpdatingInternalState() {
      return this.currentTransition?.extractedUrl.toString() !== this.currentTransition?.currentUrlTree.toString();
    }
    isUpdatedBrowserUrl() {
      let currentBrowserUrl = this.urlHandlingStrategy.extract(this.urlSerializer.parse(this.location.path(true))), currentNavigation = untracked2(this.currentNavigation), targetBrowserUrl = currentNavigation?.targetBrowserUrl ?? currentNavigation?.extractedUrl;
      return currentBrowserUrl.toString() !== targetBrowserUrl?.toString() && !currentNavigation?.extras.skipLocationChange;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || NavigationTransitions2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: NavigationTransitions2, factory: NavigationTransitions2.\u0275fac });
  }
  return NavigationTransitions2;
})();
function isBrowserTriggeredNavigation(source) {
  return source !== IMPERATIVE_NAVIGATION;
}
function rollbackState(t) {
  for (let r of t.newlyCreatedRoutes ?? []) r._localInjector?.destroy(), r._localInjector = void 0;
  resetPendingRoutes(t.targetRouterState);
}
function resetPendingRoutes(targetRouterState) {
  if (!targetRouterState) return;
  let traverse = (node) => {
    node.value.pending?.set(false), node.children.forEach(traverse);
  };
  traverse(targetRouterState._root);
}
var ROUTE_INJECTOR_CLEANUP = new InjectionToken("");
var RouteReuseStrategy = (() => {
  class RouteReuseStrategy2 {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || RouteReuseStrategy2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: RouteReuseStrategy2, factory: () => inject2(DefaultRouteReuseStrategy) });
  }
  return RouteReuseStrategy2;
})(), BaseRouteReuseStrategy = class {
  shouldDetach(route) {
    return false;
  }
  store(route, detachedTree) {
  }
  shouldAttach(route) {
    return false;
  }
  retrieve(route) {
    return null;
  }
  shouldReuseRoute(future, curr) {
    return future.routeConfig === curr.routeConfig;
  }
  shouldDestroyInjector(route) {
    return true;
  }
}, DefaultRouteReuseStrategy = (() => {
  class DefaultRouteReuseStrategy2 extends BaseRouteReuseStrategy {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || DefaultRouteReuseStrategy2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: DefaultRouteReuseStrategy2, factory: DefaultRouteReuseStrategy2.\u0275fac });
  }
  return DefaultRouteReuseStrategy2;
})(), StateManager = (() => {
  class StateManager2 {
    urlSerializer = inject2(UrlSerializer);
    options = inject2(ROUTER_CONFIGURATION, { optional: true }) || {};
    canceledNavigationResolution = this.options.canceledNavigationResolution || "replace";
    location = inject2(Location);
    urlHandlingStrategy = inject2(UrlHandlingStrategy);
    urlUpdateStrategy = this.options.urlUpdateStrategy || "deferred";
    currentUrlTree = new UrlTree();
    getCurrentUrlTree() {
      return this.currentUrlTree;
    }
    rawUrlTree = this.currentUrlTree;
    getRawUrlTree() {
      return this.rawUrlTree;
    }
    createBrowserPath({ finalUrl, initialUrl, targetBrowserUrl }) {
      let rawUrl = finalUrl !== void 0 ? this.urlHandlingStrategy.merge(finalUrl, initialUrl) : initialUrl, url = targetBrowserUrl ?? rawUrl;
      return url instanceof UrlTree ? this.urlSerializer.serialize(url) : url;
    }
    routerUrlState(navigation) {
      return navigation?.targetBrowserUrl === void 0 || navigation?.finalUrl === void 0 ? {} : { \u0275routerUrl: this.urlSerializer.serialize(navigation.finalUrl) };
    }
    commitTransition({ targetRouterState, finalUrl, initialUrl }) {
      finalUrl && targetRouterState ? (this.currentUrlTree = finalUrl, this.rawUrlTree = this.urlHandlingStrategy.merge(finalUrl, initialUrl), this.routerState = targetRouterState) : this.rawUrlTree = initialUrl;
    }
    routerState = createEmptyState(null, inject2(EnvironmentInjector));
    getRouterState() {
      return this.routerState;
    }
    _stateMemento = this.createStateMemento();
    get stateMemento() {
      return this._stateMemento;
    }
    updateStateMemento() {
      this._stateMemento = this.createStateMemento();
    }
    createStateMemento() {
      return { rawUrlTree: this.rawUrlTree, currentUrlTree: this.currentUrlTree, routerState: this.routerState };
    }
    restoredState() {
      return this.location.getState();
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || StateManager2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: StateManager2, factory: () => inject2(HistoryStateManager) });
  }
  return StateManager2;
})(), HistoryStateManager = (() => {
  class HistoryStateManager2 extends StateManager {
    currentPageId = 0;
    lastSuccessfulId = -1;
    get browserPageId() {
      return this.canceledNavigationResolution !== "computed" ? this.currentPageId : this.restoredState()?.\u0275routerPageId ?? this.currentPageId;
    }
    registerNonRouterCurrentEntryChangeListener(listener) {
      return this.location.subscribe((event) => {
        event.type === "popstate" && setTimeout(() => {
          listener(event.url, event.state, "popstate", { replaceUrl: true }, event.hasUAVisualTransition);
        });
      });
    }
    handleRouterEvent(e, currentTransition) {
      e instanceof NavigationStart ? this.updateStateMemento() : e instanceof NavigationSkipped ? this.commitTransition(currentTransition) : e instanceof RoutesRecognized ? this.urlUpdateStrategy === "eager" && (currentTransition.extras.skipLocationChange || this.setBrowserUrl(this.createBrowserPath(currentTransition), currentTransition)) : e instanceof BeforeActivateRoutes ? (this.commitTransition(currentTransition), this.urlUpdateStrategy === "deferred" && !currentTransition.extras.skipLocationChange && this.setBrowserUrl(this.createBrowserPath(currentTransition), currentTransition)) : e instanceof NavigationCancel && !isRedirectingEvent(e) ? this.restoreHistory(currentTransition) : e instanceof NavigationError ? this.restoreHistory(currentTransition, true) : e instanceof NavigationEnd && (this.lastSuccessfulId = e.id, this.currentPageId = this.browserPageId);
    }
    setBrowserUrl(path, navigation) {
      let { extras, id } = navigation, { replaceUrl, state } = extras;
      if (this.location.isCurrentPathEqualTo(path) || replaceUrl) {
        let currentBrowserPageId = this.browserPageId, newState = __spreadValues(__spreadValues({}, state), this.generateNgRouterState(id, currentBrowserPageId, navigation));
        this.location.replaceState(path, "", newState);
      } else {
        let newState = __spreadValues(__spreadValues({}, state), this.generateNgRouterState(id, this.browserPageId + 1, navigation));
        this.location.go(path, "", newState);
      }
    }
    restoreHistory(navigation, restoringFromCaughtError = false) {
      if (this.canceledNavigationResolution === "computed") {
        let currentBrowserPageId = this.browserPageId, targetPagePosition = this.currentPageId - currentBrowserPageId;
        targetPagePosition !== 0 ? this.location.historyGo(targetPagePosition) : this.getCurrentUrlTree() === navigation.finalUrl && targetPagePosition === 0 && (this.resetInternalState(navigation), this.resetUrlToCurrentUrlTree());
      } else this.canceledNavigationResolution === "replace" && (restoringFromCaughtError && this.resetInternalState(navigation), this.resetUrlToCurrentUrlTree());
    }
    resetInternalState({ finalUrl }) {
      this.routerState = this.stateMemento.routerState, this.currentUrlTree = this.stateMemento.currentUrlTree, this.rawUrlTree = this.urlHandlingStrategy.merge(this.currentUrlTree, finalUrl ?? this.rawUrlTree);
    }
    resetUrlToCurrentUrlTree() {
      this.location.replaceState(this.urlSerializer.serialize(this.getRawUrlTree()), "", this.generateNgRouterState(this.lastSuccessfulId, this.currentPageId));
    }
    generateNgRouterState(navigationId, routerPageId, navigation) {
      return this.canceledNavigationResolution === "computed" ? __spreadValues({ navigationId, \u0275routerPageId: routerPageId }, this.routerUrlState(navigation)) : __spreadValues({ navigationId }, this.routerUrlState(navigation));
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || HistoryStateManager2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: HistoryStateManager2, factory: HistoryStateManager2.\u0275fac });
  }
  return HistoryStateManager2;
})();
function afterNextNavigation(router, action) {
  router.events.pipe(filter((e) => e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError || e instanceof NavigationSkipped), map((e) => e instanceof NavigationEnd || e instanceof NavigationSkipped ? 0 : (e instanceof NavigationCancel ? e.code === NavigationCancellationCode.Redirect || e.code === NavigationCancellationCode.SupersededByNewNavigation : false) ? 2 : 1), filter((result) => result !== 2), take(1)).subscribe(() => {
    action();
  });
}
var Router = (() => {
  class Router2 {
    get currentUrlTree() {
      return this.stateManager.getCurrentUrlTree();
    }
    get rawUrlTree() {
      return this.stateManager.getRawUrlTree();
    }
    disposed = false;
    nonRouterCurrentEntryChangeSubscription;
    console = inject2(Console);
    stateManager = inject2(StateManager);
    options = inject2(ROUTER_CONFIGURATION, { optional: true }) || {};
    pendingTasks = inject2(PendingTasksInternal);
    urlUpdateStrategy = this.options.urlUpdateStrategy || "deferred";
    navigationTransitions = inject2(NavigationTransitions);
    urlSerializer = inject2(UrlSerializer);
    location = inject2(Location);
    urlHandlingStrategy = inject2(UrlHandlingStrategy);
    injector = inject2(EnvironmentInjector);
    _events = new Subject();
    get events() {
      return this._events;
    }
    get routerState() {
      return this.stateManager.getRouterState();
    }
    navigated = false;
    routeReuseStrategy = inject2(RouteReuseStrategy);
    injectorCleanup = inject2(ROUTE_INJECTOR_CLEANUP, { optional: true });
    onSameUrlNavigation = this.options.onSameUrlNavigation || "ignore";
    config = inject2(ROUTES, { optional: true })?.flat() ?? [];
    componentInputBindingEnabled = !!inject2(INPUT_BINDER, { optional: true });
    currentNavigation = this.navigationTransitions.currentNavigation.asReadonly();
    constructor() {
      this.resetConfig(this.config), this.navigationTransitions.setupNavigations(this).subscribe({ error: (e) => {
      } }), this.subscribeToNavigationEvents();
    }
    eventsSubscription = new Subscription();
    subscribeToNavigationEvents() {
      let subscription = this.navigationTransitions.events.subscribe((e) => {
        try {
          let currentTransition = this.navigationTransitions.currentTransition, currentNavigation = untracked2(this.navigationTransitions.currentNavigation);
          if (currentTransition !== null && currentNavigation !== null) {
            if (this.stateManager.handleRouterEvent(e, currentNavigation), e instanceof NavigationCancel && e.code !== NavigationCancellationCode.Redirect && e.code !== NavigationCancellationCode.SupersededByNewNavigation) this.navigated = true;
            else if (e instanceof NavigationEnd) this.navigated = true, this.injectorCleanup?.(this.routeReuseStrategy, this.routerState, this.config);
            else if (e instanceof RedirectRequest) {
              let opts = e.navigationBehaviorOptions, mergedTree = this.urlHandlingStrategy.merge(e.url, currentTransition.currentRawUrl), extras = __spreadValues({ scroll: currentTransition.extras.scroll, browserUrl: currentTransition.extras.browserUrl, info: currentTransition.extras.info, skipLocationChange: currentTransition.extras.skipLocationChange, replaceUrl: currentTransition.extras.replaceUrl || this.urlUpdateStrategy === "eager" || isBrowserTriggeredNavigation(currentTransition.source) }, opts);
              this.scheduleNavigation(mergedTree, IMPERATIVE_NAVIGATION, null, extras, currentTransition.hasUAVisualTransition, { resolve: currentTransition.resolve, reject: currentTransition.reject, promise: currentTransition.promise });
            }
          }
          isPublicRouterEvent(e) && this._events.next(e);
        } catch (e2) {
          this.navigationTransitions.transitionAbortWithErrorSubject.next(e2);
        }
      });
      this.eventsSubscription.add(subscription);
    }
    resetRootComponentType(rootComponentType) {
      this.routerState.root.component = rootComponentType, this.navigationTransitions.rootComponentType = rootComponentType;
    }
    initialNavigation() {
      this.setUpLocationChangeListener(), this.navigationTransitions.hasRequestedNavigation || this.navigateToSyncWithBrowser(this.location.path(true), IMPERATIVE_NAVIGATION, this.stateManager.restoredState(), { replaceUrl: true });
    }
    setUpLocationChangeListener() {
      this.nonRouterCurrentEntryChangeSubscription ??= this.stateManager.registerNonRouterCurrentEntryChangeListener((url, state, source, extras, hasUAVisualTransition) => {
        this.navigateToSyncWithBrowser(url, source, state, extras, hasUAVisualTransition);
      });
    }
    navigateToSyncWithBrowser(url, source, state, extras, hasUAVisualTransition) {
      let restoredState = state?.navigationId ? state : null, routerUrl = state?.\u0275routerUrl ?? url;
      if (state?.\u0275routerUrl && (extras = __spreadProps(__spreadValues({}, extras), { browserUrl: url })), state) {
        let stateCopy = __spreadValues({}, state);
        delete stateCopy.navigationId, delete stateCopy.\u0275routerPageId, delete stateCopy.\u0275routerUrl, Object.keys(stateCopy).length !== 0 && (extras.state = stateCopy);
      }
      let urlTree = this.parseUrl(routerUrl);
      this.scheduleNavigation(urlTree, source, restoredState, extras, hasUAVisualTransition).catch((e) => {
        this.disposed || this.injector.get(INTERNAL_APPLICATION_ERROR_HANDLER)(e);
      });
    }
    get url() {
      return this.serializeUrl(this.currentUrlTree);
    }
    getCurrentNavigation() {
      return untracked2(this.navigationTransitions.currentNavigation);
    }
    get lastSuccessfulNavigation() {
      return this.navigationTransitions.lastSuccessfulNavigation;
    }
    resetConfig(config2) {
      this.config = config2.map(standardizeConfig), this.navigated = false;
    }
    ngOnDestroy() {
      this.dispose();
    }
    dispose() {
      this._events.unsubscribe(), this.navigationTransitions.complete(), this.nonRouterCurrentEntryChangeSubscription?.unsubscribe(), this.nonRouterCurrentEntryChangeSubscription = void 0, this.disposed = true, this.eventsSubscription.unsubscribe();
    }
    createUrlTree(commands, navigationExtras = {}) {
      let { relativeTo, queryParams, fragment, queryParamsHandling, preserveFragment } = navigationExtras, f = preserveFragment ? this.currentUrlTree.fragment : fragment, q = null;
      switch (queryParamsHandling ?? this.options.defaultQueryParamsHandling) {
        case "merge":
          q = __spreadValues(__spreadValues({}, this.currentUrlTree.queryParams), queryParams);
          break;
        case "preserve":
          q = this.currentUrlTree.queryParams;
          break;
        default:
          q = queryParams || null;
      }
      q !== null && (q = this.removeEmptyProps(q));
      let relativeToUrlSegmentGroup;
      try {
        let relativeToSnapshot = relativeTo ? relativeTo.snapshot : this.routerState.snapshot.root;
        relativeToUrlSegmentGroup = createSegmentGroupFromRoute(relativeToSnapshot);
      } catch {
        (typeof commands[0] != "string" || commands[0][0] !== "/") && (commands = []), relativeToUrlSegmentGroup = this.currentUrlTree.root;
      }
      return createUrlTreeFromSegmentGroup(relativeToUrlSegmentGroup, commands, q, f ?? null, this.urlSerializer);
    }
    navigateByUrl(url, extras = { skipLocationChange: false }) {
      let urlTree = isUrlTree(url) ? url : this.parseUrl(url), mergedTree = this.urlHandlingStrategy.merge(urlTree, this.rawUrlTree);
      return this.scheduleNavigation(mergedTree, IMPERATIVE_NAVIGATION, null, extras);
    }
    navigate(commands, extras = { skipLocationChange: false }) {
      return validateCommands(commands), this.navigateByUrl(this.createUrlTree(commands, extras), extras);
    }
    serializeUrl(url) {
      return this.urlSerializer.serialize(url);
    }
    parseUrl(url) {
      try {
        return this.urlSerializer.parse(url);
      } catch {
        return this.console.warn(formatRuntimeError(4018, false)), this.urlSerializer.parse("/");
      }
    }
    isActive(url, matchOptions) {
      let options;
      if (matchOptions === true ? options = __spreadValues({}, exactMatchOptions) : matchOptions === false ? options = __spreadValues({}, subsetMatchOptions) : options = __spreadValues(__spreadValues({}, subsetMatchOptions), matchOptions), isUrlTree(url)) return containsTree(this.currentUrlTree, url, options);
      let urlTree = this.parseUrl(url);
      return containsTree(this.currentUrlTree, urlTree, options);
    }
    removeEmptyProps(params) {
      return Object.entries(params).reduce((result, [key, value]) => (value != null && (result[key] = value), result), {});
    }
    scheduleNavigation(rawUrl, source, restoredState, extras, hasUAVisualTransition, priorPromise) {
      if (this.disposed) return Promise.resolve(false);
      let resolve, reject, promise;
      priorPromise ? (resolve = priorPromise.resolve, reject = priorPromise.reject, promise = priorPromise.promise) : promise = new Promise((res, rej) => {
        resolve = res, reject = rej;
      });
      let taskId = this.pendingTasks.add();
      return afterNextNavigation(this, () => {
        queueMicrotask(() => this.pendingTasks.remove(taskId));
      }), this.navigationTransitions.handleNavigationRequest({ source, restoredState, currentUrlTree: this.currentUrlTree, currentRawUrl: this.currentUrlTree, rawUrl, extras, hasUAVisualTransition, resolve, reject, promise, currentSnapshot: this.routerState.snapshot, currentRouterState: this.routerState }), promise.catch(Promise.reject.bind(Promise));
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Router2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: Router2, factory: Router2.\u0275fac });
  }
  return Router2;
})();
function validateCommands(commands) {
  for (let i = 0; i < commands.length; i++) if (commands[i] == null) throw new RuntimeError(4008, false);
}
var ROUTER_SCROLLER = new InjectionToken("");
function provideRouter(routes2, ...features) {
  return makeEnvironmentProviders([{ provide: ROUTES, multi: true, useValue: routes2 }, { provide: ActivatedRoute, useFactory: rootRoute }, { provide: APP_BOOTSTRAP_LISTENER, multi: true, useFactory: getBootstrapListener }, features.map((feature) => feature.\u0275providers)]);
}
function rootRoute() {
  return inject2(Router).routerState.root;
}
function routerFeature(kind, providers) {
  return { \u0275kind: kind, \u0275providers: providers };
}
function getBootstrapListener() {
  let injector = inject2(Injector);
  return (bootstrappedComponentRef) => {
    let ref = injector.get(ApplicationRef);
    if (bootstrappedComponentRef !== ref.components[0]) return;
    let router = injector.get(Router), bootstrapDone = injector.get(BOOTSTRAP_DONE);
    injector.get(INITIAL_NAVIGATION) === 1 && router.initialNavigation(), injector.get(ROUTER_PRELOADER, null, { optional: true })?.setUpPreloading(), injector.get(ROUTER_SCROLLER, null, { optional: true })?.init(), router.resetRootComponentType(ref.componentTypes[0]), bootstrapDone.closed || (bootstrapDone.next(), bootstrapDone.complete(), bootstrapDone.unsubscribe());
  };
}
var BOOTSTRAP_DONE = new InjectionToken("", { factory: () => new Subject() }), INITIAL_NAVIGATION = new InjectionToken("", { factory: () => 1 });
var ROUTER_PRELOADER = new InjectionToken("");
function withComponentInputBinding(options = {}) {
  return routerFeature(8, [{ provide: INPUT_BINDER, useFactory: () => new RoutedComponentInputBinder(options, inject2(ROUTER_RESOURCES_FEATURE, { optional: true })) }]);
}
var App = class _App {
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _App)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _App, selectors: [["den-root"]], decls: 1, vars: 0, template: function(rf, ctx) {
    rf & 1 && \u0275\u0275element(0, "router-outlet");
  }, dependencies: [RouterOutlet], encapsulation: 2 });
};
function isBusy(agent) {
  return agent.activity === "thinking" || agent.activity === "tool" || agent.activity === "waiting";
}
var AgentSelection = class _AgentSelection {
  selected = signal(null);
  agentId = this.selected.asReadonly();
  select(agentId) {
    this.selected.set(agentId);
  }
  toggle(agentId) {
    this.selected.update((current) => current === agentId ? null : agentId);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _AgentSelection)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _AgentSelection, factory: _AgentSelection.\u0275fac, providedIn: "root" });
};
var STALE_AFTER_MS = { thinking: 3e5, tool: 6e5 };
function isStale(agent, now) {
  let limit = STALE_AFTER_MS[agent.activity];
  return limit !== void 0 && now - agent.updatedAt > limit;
}
var activityByKind = { "session-start": "idle", "session-end": "gone", prompt: "thinking", "tool-start": "tool", "tool-end": "thinking", "tool-error": "error", "subagent-start": "thinking", "subagent-stop": "done", waiting: "waiting", stop: "done", interrupted: "interrupted" }, isVisibilityKind = (kind) => kind === "dismissed" || kind === "recalled";
function applyVisibility(agents, event) {
  let next = new Map(agents), target = agents.get(event.agentId);
  if (!target) return next;
  let dismissed = event.kind === "dismissed", isSession = !target.parentAgentId;
  for (let [id, agent] of agents) (id === target.agentId || isSession && agent.sessionId === target.sessionId) && next.set(id, __spreadProps(__spreadValues({}, agent), { dismissed }));
  return next;
}
function reduceAgents(agents, event) {
  if (isVisibilityKind(event.kind)) return applyVisibility(agents, event);
  let next = new Map(agents), previous = agents.get(event.agentId), toolCounts = __spreadValues({}, previous?.toolCounts);
  event.kind === "tool-start" && event.toolCategory && (toolCounts[event.toolCategory] = (toolCounts[event.toolCategory] ?? 0) + 1);
  let isToolKind = event.kind === "tool-start" || event.kind === "tool-error";
  if (next.set(event.agentId, { agentId: event.agentId, sessionId: event.sessionId, parentAgentId: event.parentAgentId ?? previous?.parentAgentId, source: event.source, cwd: previous?.cwd ?? event.cwd, activity: activityByKind[event.kind], toolName: isToolKind ? event.toolName : void 0, toolCategory: isToolKind ? event.toolCategory : void 0, detail: event.detail ?? (isToolKind ? void 0 : previous?.detail), title: event.title ?? previous?.title, startedAt: previous?.startedAt ?? event.timestamp, updatedAt: event.timestamp, toolCounts, dismissed: false }), event.kind === "session-end") for (let [id, agent] of next) agent.sessionId === event.sessionId && next.set(id, __spreadProps(__spreadValues({}, agent), { activity: "gone", updatedAt: event.timestamp }));
  return next;
}
function collectorSocketUrl() {
  let url = new URL("/ws", location.href);
  return url.protocol = url.protocol === "https:" ? "wss:" : "ws:", url.toString();
}
var MIN_RETRY_MS = 1e3, MAX_RETRY_MS = 1e4, CollectorSocket = class _CollectorSocket {
  connection = signal("connecting");
  messageListeners = /* @__PURE__ */ new Set();
  openListeners = /* @__PURE__ */ new Set();
  socket;
  retryMs = MIN_RETRY_MS;
  retryTimer;
  started = false;
  destroyed = false;
  status = this.connection.asReadonly();
  constructor() {
    inject2(DestroyRef).onDestroy(() => {
      this.destroyed = true, clearTimeout(this.retryTimer), this.socket?.close();
    });
  }
  connect() {
    this.started || (this.started = true, this.open());
  }
  onMessage(listener) {
    return this.messageListeners.add(listener), () => this.messageListeners.delete(listener);
  }
  onOpen(listener) {
    return this.openListeners.add(listener), () => this.openListeners.delete(listener);
  }
  send(message) {
    this.socket?.readyState === WebSocket.OPEN && this.socket.send(JSON.stringify(message));
  }
  open() {
    this.connection.set("connecting");
    let socket = new WebSocket(collectorSocketUrl());
    this.socket = socket, socket.addEventListener("open", () => {
      this.retryMs = MIN_RETRY_MS, this.connection.set("online"), this.openListeners.forEach((listener) => listener());
    }), socket.addEventListener("message", (event) => {
      let message = JSON.parse(event.data);
      this.messageListeners.forEach((listener) => listener(message));
    }), socket.addEventListener("close", () => {
      this.destroyed || (this.connection.set("offline"), this.retryTimer = setTimeout(() => this.open(), this.retryMs), this.retryMs = Math.min(this.retryMs * 2, MAX_RETRY_MS));
    });
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _CollectorSocket)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _CollectorSocket, factory: _CollectorSocket.\u0275fac, providedIn: "root" });
};
var context2, recordings = /* @__PURE__ */ new Map(), unlockListeners = /* @__PURE__ */ new Set();
function audioContext() {
  return !context2 && typeof AudioContext < "u" && (context2 = new AudioContext(), context2.addEventListener("statechange", () => {
    for (let listener of unlockListeners) listener(isAudioUnlocked());
  })), context2;
}
function isAudioUnlocked() {
  return context2?.state === "running";
}
function watchAudioUnlocked(listener) {
  return listener(isAudioUnlocked()), unlockListeners.add(listener), () => unlockListeners.delete(listener);
}
function loadRecording(audio, url) {
  let recording = recordings.get(url);
  return recording || (recording = fetch(url).then((response) => response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))).then((data) => audio.decodeAudioData(data)).catch(() => null), recordings.set(url, recording)), recording;
}
function playRecording(audio, buffer, sound, pitchScale) {
  let start = audio.currentTime + 0.01, source = audio.createBufferSource();
  source.buffer = buffer, source.playbackRate.value = pitchScale;
  let gain = audio.createGain();
  source.connect(gain).connect(audio.destination);
  let naturalLength = buffer.duration / pitchScale, length = sound.maxDurationMs ? Math.min(naturalLength, sound.maxDurationMs / 1e3) : naturalLength, fade = Math.min((sound.fadeOutMs ?? 0) / 1e3, length);
  gain.gain.setValueAtTime(1, start), fade > 0 && (gain.gain.setValueAtTime(1, start + length - fade), gain.gain.linearRampToValueAtTime(0, start + length)), source.start(start), source.stop(start + length + 0.02);
}
function preloadSound(sound) {
  let audio = audioContext();
  audio && loadRecording(audio, sound.url);
}
function unlockAudio() {
  return audioContext()?.resume() ?? Promise.resolve();
}
function unlockAudioOnFirstGesture() {
  let unlock = () => {
    unlockAudio(), window.removeEventListener("pointerdown", unlock), window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock), window.addEventListener("keydown", unlock);
}
function playSound(sound, options = {}) {
  let audio = audioContext();
  if (!audio || audio.state !== "running") return;
  let pitchScale = options.pitchScale ?? 1;
  loadRecording(audio, sound.url).then((buffer) => {
    buffer && playRecording(audio, buffer, sound, pitchScale);
  });
}
function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) hash ^= value.charCodeAt(index), hash = Math.imul(hash, 16777619);
  return hash >>> 0;
}
function pickByHash(key, items) {
  let item = items[hashString(key) % items.length];
  if (item === void 0) throw new Error("pickByHash: items must not be empty");
  return item;
}
function injectNow(periodMs = 1e3) {
  let now = signal(Date.now()), timer2 = setInterval(() => now.set(Date.now()), periodMs);
  return inject2(DestroyRef).onDestroy(() => clearInterval(timer2)), now.asReadonly();
}
var MISSING_COLOR = "#ff00ff", sheetCache = /* @__PURE__ */ new Map();
function paletteKey(palette) {
  return Object.entries(palette).map(([key, color]) => `${key}${color}`).join();
}
function patchFrame(base2, patches) {
  return base2.map((row, index) => patches[index] ?? row);
}
function renderSpriteSheet(art, palette) {
  let key = `${art.id}|${paletteKey(palette)}`, cached = sheetCache.get(key);
  if (cached) return cached;
  let canvas = document.createElement("canvas");
  canvas.width = art.width * art.frames.length, canvas.height = art.height;
  let context3 = canvas.getContext("2d");
  if (!context3) return "";
  art.frames.forEach((frame, frameIndex) => {
    frame.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        let char = row[x];
        char === void 0 || char === "." || (context3.fillStyle = palette[char] ?? MISSING_COLOR, context3.fillRect(frameIndex * art.width + x, y, 1, 1));
      }
    });
  });
  let url = canvas.toDataURL("image/png");
  return sheetCache.set(key, url), url;
}
var KITTEN_LINGER_MS = 3e3, LEAVE_MS = 2500, isResting = (agent) => agent.activity === "done" || agent.activity === "interrupted", AgentStore = class _AgentStore {
  socket = inject2(CollectorSocket);
  agents = signal(/* @__PURE__ */ new Map());
  now = injectNow(1e3);
  transitionListeners = /* @__PURE__ */ new Set();
  status = this.socket.status;
  visible = computed(() => {
    let now = this.now();
    return [...this.agents().values()].filter((agent) => {
      if (agent.dismissed) return false;
      let since = now - agent.updatedAt;
      return agent.activity === "gone" ? since < LEAVE_MS : !(agent.parentAgentId && isResting(agent) && since > KITTEN_LINGER_MS);
    });
  });
  hidden = computed(() => {
    let agents = this.agents();
    return [...agents.values()].filter((agent) => !agent.dismissed || agent.activity === "gone" ? false : !agent.parentAgentId || agents.get(agent.parentAgentId)?.dismissed !== true);
  });
  staleIds = computed(() => {
    let now = this.now();
    return new Set(this.visible().filter((agent) => isStale(agent, now)).map((agent) => agent.agentId));
  });
  constructor() {
    let unsubscribe = this.socket.onMessage((message) => this.apply(message));
    inject2(DestroyRef).onDestroy(unsubscribe);
  }
  connect() {
    this.socket.connect();
  }
  onTransition(listener) {
    return this.transitionListeners.add(listener), () => this.transitionListeners.delete(listener);
  }
  byId(agentId) {
    return this.agents().get(agentId);
  }
  apply(message) {
    if (message.type === "snapshot") this.agents.set(new Map(message.agents.map((agent) => [agent.agentId, agent])));
    else if (message.type === "event") {
      let { event } = message, from2 = this.agents().get(event.agentId)?.activity;
      this.agents.update((agents) => reduceAgents(agents, event));
      let agent = this.agents().get(event.agentId);
      agent && this.transitionListeners.forEach((listener) => listener({ agent, from: from2, event }));
    }
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _AgentStore)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _AgentStore, factory: _AgentStore.\u0275fac, providedIn: "root" });
};
var UNKNOWN_ROOM = "somewhere";
function roomName(cwd) {
  return cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? cwd;
}
function groupIntoRooms(agents) {
  let byId = new Map(agents.map((agent) => [agent.agentId, agent])), rooms = /* @__PURE__ */ new Map();
  for (let agent of agents) {
    let cwd = (agent.parentAgentId ? byId.get(agent.parentAgentId)?.cwd : void 0) ?? agent.cwd ?? UNKNOWN_ROOM, key = cwd.replaceAll("\\", "/").toLowerCase(), room = rooms.get(key) ?? { id: key, name: roomName(cwd), agents: [] };
    room.agents.push(agent), rooms.set(key, room);
  }
  return [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name));
}
var base = { k: "#1e1824", p: "#f29bb0", g: "#8fd16a" }, furs = [{ o: "#f29b44", d: "#c46a1f", w: "#fff3e0" }, { o: "#9aa3ad", d: "#6b7480", w: "#eef1f4" }, { o: "#3a3440", d: "#27222c", w: "#5c5466", g: "#f5d547" }, { o: "#f3eee6", d: "#d9cfc0", w: "#ffffff", g: "#7ec8f2" }, { o: "#e9dcc4", d: "#6b4a33", w: "#f7efe2", g: "#7ec8f2" }, { o: "#b98a5e", d: "#7a5436", w: "#f1e3cf" }];
function catPalette(sessionId) {
  return __spreadValues(__spreadValues({}, base), pickByHash(sessionId, furs));
}
var names = ["Barsik", "Murzik", "Luna", "Simba", "Pixel", "Byte", "Null", "Async", "Promise", "Lambda", "Mochi", "Tofu", "Kernel", "Cookie", "Semicolon", "Git"];
function catName(agentId) {
  return pickByHash(agentId, names);
}
var catSounds = { "needs-you": { url: "sounds/cat-meow.mp3" }, finished: { url: "sounds/cat-purr.mp3", maxDurationMs: 1500, fadeOutMs: 400 } };
var sit = ["................", "...k........k...", "..kpk......kpk..", "..kookkkkkkook..", "..kooooddooook..", "..koggooooggok..", "..kogkooookgok..", "..koowwppwwook..", "..kowwkwwkwwok..", "...kooooooook...", "..koowwwwwwook..", "..kodwwwwwwdok.k", "..kodowwwwodok.k", "..kooooooooookk.", "..kowwokkowwok..", "...kkkkkkkkkk..."], tailSwish = patchFrame(sit, { 10: "..koowwwwwwook.k", 11: "..kodwwwwwwdok.k", 12: "..kodowwwwodokk.", 13: "..kooooooooook.." }), eyesUp = { 5: "..kokgooookgok..", 6: "..koggooooggok.." }, eyesDown = { 5: "..kokkooookkok..", 6: "..koggooooggok.." }, pawUp = { 11: "..kodwwwwwwdkwk.", 12: "..kodowwwwodkwk.", 13: "..koooooooookk..", 14: "..kowwokkooook.." }, mouthOpen = { 8: "..kowkppppkwok.." }, mouthWide = { 8: "..kowkppppkwok..", 9: "...kokppppkok..." }, hissHead = { 0: "....k.k..k.k....", 1: "................", 2: "..kk........kk..", 3: "..kpkkkkkkkkpk..", 5: "..kokkooookkok..", 6: "..koggooooggok.." }, loaf = ["................", "................", "................", "................", "................", "................", "................", "................", "..k....k........", ".kpk..kpk.......", ".kookkook.kkkkk.", ".kooooooooooook.", ".kokkokkooodook.", ".koowpwooooodok.", ".kowwowwooooook.", "..kkkkkkkkkkkk.."], loafBreath = patchFrame(loaf, { 10: ".kookkookkkkkkk." }), cat = (id, fps, ...frames) => ({ id: `cat-${id}`, width: 16, height: 16, fps, frames }), catSprites = { sit: cat("sit", 1.5, sit, sit, tailSwish, sit), think: cat("think", 1.5, patchFrame(sit, eyesUp), patchFrame(tailSwish, eyesUp)), sniff: cat("sniff", 3, patchFrame(sit, eyesDown), patchFrame(sit, __spreadProps(__spreadValues({}, eyesDown), { 7: "..koowwkkwwook.." }))), paw: cat("paw", 4, patchFrame(sit, eyesDown), patchFrame(sit, __spreadValues(__spreadValues({}, eyesDown), pawUp))), yowl: cat("yowl", 3, patchFrame(sit, __spreadValues(__spreadValues({}, eyesUp), mouthOpen)), patchFrame(sit, __spreadValues(__spreadValues({}, eyesUp), mouthWide))), hiss: cat("hiss", 6, patchFrame(sit, __spreadValues(__spreadValues({}, hissHead), mouthOpen)), patchFrame(sit, __spreadProps(__spreadValues(__spreadValues({}, hissHead), mouthWide), { 0: "...k.k....k.k..." }))), sleep: cat("sleep", 1, loaf, loaf, loafBreath, loafBreath) };
var stationPalette = { k: "#1e1824", n: "#8a5a3b", m: "#6e4529", r: "#d9534f", b: "#4a78c2", e: "#5ba35b", w: "#fdf6e3", c: "#b7a07a", t: "#d8c29a", v: "#3fa7a0", s: "#9fd4f5", x: "#c89b62", y: "#e8c690", q: "#9a7cc9", u: "#c7604a", z: "#e0a458" }, empty = "................", station = (id, rows) => ({ id: `station-${id}`, width: 16, height: 16, fps: 1, frames: [rows] }), books = station("books", [...Array(8).fill(empty), "....kkkkkkkk....", "....kbbbbbbk....", "...kkkkkkkkkk...", "...krrrrrrrrk...", "...kkkkkkkkkk...", "..keeeeeeeeeek..", "..kewwwwwwwwek..", "..kkkkkkkkkkkk.."]), post = station("post", ["....kkkkkkkk....", "....kcccccck....", "....kkkkkkkk....", ...Array.from({ length: 10 }, (_, index) => index % 2 === 0 ? "......kttk......" : "......knnk......"), "...kkkkkkkkkk...", "...kcccccccck...", "...kkkkkkkkkk..."]), table = station("table", [...Array(6).fill(empty), ".......kk.......", "......kvvk......", ".....kvvvvk.....", ".....kvvvvk.....", "......kvvk......", ".kkkkkkkkkkkkkk.", ".knnnnnnnnnnnnk.", ".kkkkkkkkkkkkkk.", "..kk........kk..", "..kk........kk.."]), windowPane = "..ksssskssssk...", window2 = station("window", ["..kkkkkkkkkkk...", windowPane, "..kswwskssssk...", windowPane, windowPane, "..kkkkkkkkkkk...", windowPane, windowPane, "..ksssskswwsk...", windowPane, "..kkkkkkkkkkk...", ".knnnnnnnnnnnk..", ...Array(4).fill(empty)]), box = station("box", [...Array(7).fill(empty), ".kk..........kk.", "..kk........kk..", "..kkkkkkkkkkkk..", "..kxxxxxxxxxxk..", "..kxxxxyyxxxxk..", "..kxxxxyyxxxxk..", "..kxxxxxxxxxxk..", "..kxxxxxxxxxxk..", "..kkkkkkkkkkkk.."]), doorPanel = "...knkmmmmknk...", doorRail = "...knkkkkkknk...", doorPlain = "...knnnnnnnnk...", door = station("door", ["...kkkkkkkkkk...", doorPlain, doorRail, doorPanel, doorPanel, doorPanel, doorRail, doorPlain, "...knnnnnnynk...", doorPlain, doorRail, doorPanel, doorPanel, doorPanel, doorRail, "...kkkkkkkkkk..."]), cushion = station("cushion", [...Array(11).fill(empty), "...kkkkkkkkkk...", "..kqqqqqqqqqqk..", ".kqqqqqqqqqqqqk.", ".kqqqqqqqqqqqqk.", "..kkkkkkkkkkkk.."]), rug = station("rug", [...Array(14).fill(empty), ".kkkkkkkkkkkkkk.", "kuzuzuzuzuzuzuzk"]), stationSprites = { books, post, table, window: window2, box, door, cushion, rug };
var poseByAction = { idle: "sit", think: "think", read: "sniff", edit: "paw", shell: "paw", web: "think", delegate: "sit", wait: "yowl", error: "hiss", sleep: "sleep", interrupted: "sit", stale: "sit" }, catsSkin = { id: "cats", name: "Cats", stationPalette, stations: [{ slot: "entrance", art: stationSprites.door, x: 6 }, { slot: "web", art: stationSprites.window, x: 19, lift: 14 }, { slot: "read", art: stationSprites.books, x: 32 }, { slot: "center", art: stationSprites.rug, x: 45 }, { slot: "edit", art: stationSprites.post, x: 58 }, { slot: "shell", art: stationSprites.table, x: 70 }, { slot: "spawn", art: stationSprites.box, x: 82 }, { slot: "rest", art: stationSprites.cushion, x: 94 }], characterArt: (action) => catSprites[poseByAction[action]], characterPalette: catPalette, characterName: catName, sounds: catSounds, bubble: { think: "\u2026", wait: "MEOW!", error: "#@!", sleep: "z z", interrupted: "stopped", stale: "\u2026?" } };
var actionByCategory = { read: "read", edit: "edit", shell: "shell", web: "web", delegate: "delegate", other: "think" };
function actionFor(agent) {
  switch (agent.activity) {
    case "tool":
      return actionByCategory[agent.toolCategory ?? "other"];
    case "thinking":
      return "think";
    case "waiting":
      return "wait";
    case "error":
      return "error";
    case "done":
      return agent.parentAgentId ? "idle" : "sleep";
    case "interrupted":
      return agent.parentAgentId ? "idle" : "interrupted";
    default:
      return "idle";
  }
}
var slotByAction = { idle: "center", think: "center", read: "read", edit: "edit", shell: "shell", web: "web", delegate: "spawn", wait: "entrance", error: "center", sleep: "rest", interrupted: "center", stale: "center" };
function slotFor(agent) {
  let isKitten = !!agent.parentAgentId;
  return agent.activity === "gone" ? isKitten ? "spawn" : "entrance" : isKitten && (agent.activity === "done" || agent.activity === "interrupted") ? "spawn" : slotByAction[actionFor(agent)];
}
function takeUntilDestroyed(destroyRef) {
  destroyRef || (destroyRef = inject2(DestroyRef));
  let destroyed$ = new Observable((subscriber) => {
    if (destroyRef.destroyed) {
      subscriber.next();
      return;
    }
    return destroyRef.onDestroy(subscriber.next.bind(subscriber));
  });
  return (source) => source.pipe(takeUntil(destroyed$));
}
function cssClassesToArray(classes, defaultClass = "") {
  let value = classes ?? defaultClass;
  return (Array.isArray(value) ? value : [value]).flatMap((className) => className.split(/\s+/).filter(Boolean));
}
function createInjectionToken(description) {
  let token = new InjectionToken(description);
  return [(options = {}) => inject2(token, options), (value) => ({ provide: token, useValue: value }), (value) => ({ provide: token, useExisting: forwardRef(value) }), token];
}
var [injectCustomClassSettable, provideCustomClassSettable, provideCustomClassSettableExisting, SET_CLASS_TO_CUSTOM_ELEMENT_TOKEN] = createInjectionToken("@spartan-ng SET_CLASS_TO_CUSTOM_ELEMENT_TOKEN");
var [injectExposedSideProvider, provideExposedSideProvider, provideExposedSideProviderExisting, EXPOSES_SIDE_TOKEN] = createInjectionToken("@spartan-ng EXPOSES_SIDE_TOKEN"), [injectExposesStateProvider, provideExposesStateProvider, provideExposesStateProviderExisting, EXPOSES_STATE_TOKEN] = createInjectionToken("@spartan-ng EXPOSES_STATE_TOKEN");
function injectContentDimensions() {
  let host = inject2(ElementRef).nativeElement, platformId = inject2(PLATFORM_ID), destroyRef = inject2(DestroyRef), width = signal(null), height = signal(null);
  if (isPlatformServer(platformId)) return { width: width.asReadonly(), height: height.asReadonly() };
  let measure = () => {
    let previousHeight = host.style.height;
    host.style.height = "auto", width.set(host.scrollWidth), height.set(host.scrollHeight), host.style.height = previousHeight;
  };
  return afterNextRender({ read: () => {
    if (measure(), typeof ResizeObserver > "u") return;
    let frame = 0, observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame), frame = requestAnimationFrame(measure);
    }), content = host.firstElementChild;
    content && observer.observe(content), destroyRef.onDestroy(() => {
      cancelAnimationFrame(frame), observer.disconnect();
    });
  } }), { width: width.asReadonly(), height: height.asReadonly() };
}
var [injectTableClassesSettable, provideTableClassesSettable, provideTableClassesSettableExisting, SET_TABLE_CLASSES_TOKEN] = createInjectionToken("@spartan-ng SET_TABLE_CLASSES_TOKEN"), MAX_ANIMATION_WAIT_MS = 5e3, ANIMATION_WAIT_BUFFER_MS = 50;
function getActiveElementAnimations(elements) {
  return elements.filter((element) => !!element).flatMap((element) => typeof element.getAnimations == "function" ? element.getAnimations({ subtree: true }).filter((animation) => animation.playState !== "finished") : []);
}
async function waitForAnimations(animations) {
  if (!animations.length) return;
  let timeout, fallbackMs = getFallbackTimeout(animations);
  try {
    await Promise.race([Promise.allSettled(animations.map((animation) => animation.finished)), new Promise((resolve) => {
      timeout = setTimeout(resolve, fallbackMs);
    })]);
  } finally {
    timeout && clearTimeout(timeout);
  }
}
function getFallbackTimeout(animations) {
  let longestAnimation = animations.reduce((longest, animation) => {
    let endTime = animation.effect?.getComputedTiming().endTime;
    return typeof endTime == "number" && Number.isFinite(endTime) ? Math.max(longest, endTime) : longest;
  }, 0);
  return longestAnimation ? Math.min(longestAnimation + ANIMATION_WAIT_BUFFER_MS, MAX_ANIMATION_WAIT_MS) : MAX_ANIMATION_WAIT_MS;
}
var BrnCollapsibleToken = new InjectionToken("BrnCollapsibleToken");
function injectBrnCollapsible() {
  return inject2(BrnCollapsibleToken, { optional: true });
}
function provideBrnCollapsible(collapsible) {
  return { provide: BrnCollapsibleToken, useExisting: collapsible };
}
var collapsibleContentIdSequence = 0, BrnCollapsible = (() => {
  class BrnCollapsible2 {
    contentId = signal(`brn-collapsible-content-${++collapsibleContentIdSequence}`);
    expanded = model(false);
    state = computed(() => this.expanded() ? "open" : "closed");
    disabled = input(false, { transform: booleanAttribute });
    toggle() {
      this.disabled() || this.expanded.update((expanded) => !expanded);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnCollapsible2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnCollapsible2, selectors: [["", "brnCollapsible", ""], ["brn-collapsible"]], hostVars: 2, hostBindings: function(rf, ctx) {
      rf & 2 && \u0275\u0275attribute("data-state", ctx.state())("disabled", ctx.disabled() ? true : void 0);
    }, inputs: { expanded: [1, "expanded"], disabled: [1, "disabled"] }, outputs: { expanded: "expandedChange" }, exportAs: ["brnCollapsible"], features: [\u0275\u0275ProvidersFeature([provideBrnCollapsible(BrnCollapsible2)])] });
  }
  return BrnCollapsible2;
})(), BrnCollapsibleContent = (() => {
  class BrnCollapsibleContent2 {
    _collapsible = injectBrnCollapsible();
    _dimensions = injectContentDimensions();
    id = input();
    constructor() {
      if (!this._collapsible) throw Error("Collapsible content directive can only be used inside a brn-collapsible element.");
      effect(() => {
        let id = this.id(), collapsible = this._collapsible;
        !id || !collapsible || untracked2(() => collapsible.contentId.set(id));
      });
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnCollapsibleContent2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnCollapsibleContent2, selectors: [["", "brnCollapsibleContent", ""], ["brn-collapsible-content"]], hostVars: 7, hostBindings: function(rf, ctx) {
      rf & 2 && (\u0275\u0275domProperty("id", ctx._collapsible == null ? null : ctx._collapsible.contentId()), \u0275\u0275attribute("inert", (ctx._collapsible == null ? null : ctx._collapsible.state()) === "closed" ? true : void 0)("data-state", ctx._collapsible == null ? null : ctx._collapsible.state()), \u0275\u0275styleProp("--%NS%brn-collapsible-content-width", ctx._dimensions.width(), "px")("--%NS%brn-collapsible-content-height", ctx._dimensions.height(), "px"));
    }, inputs: { id: [1, "id"] } });
  }
  return BrnCollapsibleContent2;
})(), BrnCollapsibleTrigger = (() => {
  class BrnCollapsibleTrigger2 {
    _collapsible = injectBrnCollapsible();
    type = input("button");
    constructor() {
      if (!this._collapsible) throw Error("Collapsible trigger directive can only be used inside a brn-collapsible element.");
    }
    toggle() {
      this._collapsible?.toggle();
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnCollapsibleTrigger2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnCollapsibleTrigger2, selectors: [["button", "brnCollapsibleTrigger", ""]], hostVars: 5, hostBindings: function(rf, ctx) {
      rf & 1 && \u0275\u0275listener("click", function() {
        return ctx.toggle();
      }), rf & 2 && (\u0275\u0275domProperty("type", ctx.type()), \u0275\u0275attribute("data-state", ctx._collapsible == null ? null : ctx._collapsible.state())("disabled", ctx._collapsible != null && ctx._collapsible.disabled() ? true : void 0)("aria-expanded", ctx._collapsible == null ? null : ctx._collapsible.expanded())("aria-controls", ctx._collapsible == null ? null : ctx._collapsible.contentId()));
    }, inputs: { type: [1, "type"] } });
  }
  return BrnCollapsibleTrigger2;
})();
var _c0 = [[["", "denCollapsibleHeader", ""]], "*"], _c1 = ["[denCollapsibleHeader]", "*"], DenCollapsible = class _DenCollapsible {
  expanded = model(true);
  headingLevel = input(2);
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenCollapsible)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenCollapsible, selectors: [["den-collapsible"]], inputs: { expanded: [1, "expanded"], headingLevel: [1, "headingLevel"] }, outputs: { expanded: "expandedChange" }, ngContentSelectors: _c1, decls: 6, vars: 2, consts: [["brnCollapsible", "", 1, "collapsible", 3, "expandedChange", "expanded"], ["role", "heading"], ["brnCollapsibleTrigger", "", "type", "button", 1, "collapsible__trigger"], ["brnCollapsibleContent", "", 1, "collapsible__content"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275projectionDef(_c0), \u0275\u0275elementStart(0, "div", 0), \u0275\u0275twoWayListener("expandedChange", function($event) {
      return \u0275\u0275twoWayBindingSet(ctx.expanded, $event) || (ctx.expanded = $event), $event;
    }), \u0275\u0275elementStart(1, "div", 1)(2, "button", 2), \u0275\u0275projection(3), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(4, "div", 3), \u0275\u0275projection(5, 1), \u0275\u0275elementEnd()()), rf & 2 && (\u0275\u0275twoWayProperty("expanded", ctx.expanded), \u0275\u0275advance(), \u0275\u0275attribute("aria-level", ctx.headingLevel()));
  }, dependencies: [BrnCollapsible, BrnCollapsibleContent, BrnCollapsibleTrigger], styles: ["[_nghost-%COMP%]{display:block}.collapsible__trigger[_ngcontent-%COMP%]{display:block;width:100%;padding:0;font:inherit;color:inherit;text-align:inherit;background:none;border:0;cursor:pointer}.collapsible__trigger[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%den-accent);outline-offset:-2px}.collapsible__content[_ngcontent-%COMP%]{height:var(--%NS%brn-collapsible-content-height, auto);overflow:hidden;transition:height .2s steps(4)}.collapsible__content[data-state=closed][_ngcontent-%COMP%]{height:0}@media(prefers-reduced-motion:reduce){.collapsible__content[_ngcontent-%COMP%]{transition:none}}"] });
};
var DenPixelSprite = class _DenPixelSprite {
  art = input.required();
  palette = input.required();
  scale = input(4);
  flip = input(false);
  sheet = computed(() => `url(${renderSpriteSheet(this.art(), this.palette())})`);
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenPixelSprite)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenPixelSprite, selectors: [["den-pixel-sprite"]], inputs: { art: [1, "art"], palette: [1, "palette"], scale: [1, "scale"], flip: [1, "flip"] }, decls: 1, vars: 14, consts: [[1, "sprite"]], template: function(rf, ctx) {
    rf & 1 && \u0275\u0275domElement(0, "span", 0), rf & 2 && (\u0275\u0275styleProp("background-image", ctx.sheet())("--%NS%w", ctx.art().width)("--%NS%h", ctx.art().height)("--%NS%frames", ctx.art().frames.length)("--%NS%fps", ctx.art().fps)("--%NS%scale", ctx.scale()), \u0275\u0275classProp("sprite--flip", ctx.flip()));
  }, styles: ["[_nghost-%COMP%]{display:inline-block;line-height:0}.sprite[_ngcontent-%COMP%]{--%NS%frame-width: calc(var(--%NS%w) * var(--%NS%scale) * 1px);display:block;width:var(--%NS%frame-width);height:calc(var(--%NS%h) * var(--%NS%scale) * 1px);background-repeat:no-repeat;background-size:calc(var(--%NS%frame-width) * var(--%NS%frames)) 100%;image-rendering:pixelated;animation:_ngcontent-%COMP%_sprite-play calc(var(--%NS%frames) / var(--%NS%fps) * 1s) steps(var(--%NS%frames)) infinite}.sprite.sprite--flip[_ngcontent-%COMP%]{scale:-1 1}@keyframes _ngcontent-%COMP%_sprite-play{0%{background-position-x:0}to{background-position-x:calc(var(--%NS%frame-width) * var(--%NS%frames) * -1)}}@media(prefers-reduced-motion:reduce){.sprite[_ngcontent-%COMP%]{animation-duration:calc(var(--%NS%frames) / var(--%NS%fps) * 3s)}}"] });
};
var DIR_DOCUMENT = new InjectionToken("cdk-dir-doc", { providedIn: "root", factory: () => inject2(DOCUMENT) }), RTL_LOCALE_PATTERN = /^(ar|ckb|dv|he|iw|fa|nqo|ps|sd|ug|ur|yi|.*[-_](Adlm|Arab|Hebr|Nkoo|Rohg|Thaa))(?!.*[-_](Latn|Cyrl)($|-|_))($|-|_)/i;
function _resolveDirectionality(rawValue) {
  let value = rawValue?.toLowerCase() || "";
  return value === "auto" && typeof navigator < "u" && navigator?.language ? RTL_LOCALE_PATTERN.test(navigator.language) ? "rtl" : "ltr" : value === "rtl" ? "rtl" : "ltr";
}
var Directionality = (() => {
  class Directionality2 {
    get value() {
      return this.valueSignal();
    }
    valueSignal = signal("ltr");
    change = new EventEmitter();
    constructor() {
      let _document2 = inject2(DIR_DOCUMENT, { optional: true });
      if (_document2) {
        let bodyDir = _document2.body ? _document2.body.dir : null, htmlDir = _document2.documentElement ? _document2.documentElement.dir : null;
        this.valueSignal.set(_resolveDirectionality(bodyDir || htmlDir || "ltr"));
      }
    }
    ngOnDestroy() {
      this.change.complete();
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Directionality2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: Directionality2, factory: Directionality2.\u0275fac });
  }
  return Directionality2;
})();
var hasV8BreakIterator;
try {
  hasV8BreakIterator = typeof Intl < "u" && Intl.v8BreakIterator;
} catch {
  hasV8BreakIterator = false;
}
var Platform = (() => {
  class Platform2 {
    _platformId = inject2(PLATFORM_ID);
    isBrowser = this._platformId ? isPlatformBrowser(this._platformId) : typeof document == "object" && !!document;
    EDGE = this.isBrowser && /(edge)/i.test(navigator.userAgent);
    TRIDENT = this.isBrowser && /(msie|trident)/i.test(navigator.userAgent);
    BLINK = this.isBrowser && !!(window.chrome || hasV8BreakIterator) && typeof CSS < "u" && !this.EDGE && !this.TRIDENT;
    WEBKIT = this.isBrowser && /AppleWebKit/i.test(navigator.userAgent) && !this.BLINK && !this.EDGE && !this.TRIDENT;
    IOS = this.isBrowser && /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);
    FIREFOX = this.isBrowser && /(firefox|minefield)/i.test(navigator.userAgent);
    ANDROID = this.isBrowser && /android/i.test(navigator.userAgent) && !this.TRIDENT;
    SAFARI = this.isBrowser && /safari/i.test(navigator.userAgent) && this.WEBKIT;
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Platform2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: Platform2, factory: Platform2.\u0275fac });
  }
  return Platform2;
})();
var shadowDomIsSupported;
function _supportsShadowDom() {
  if (shadowDomIsSupported == null) {
    let head = typeof document < "u" ? document.head : null;
    shadowDomIsSupported = !!(head && (head.createShadowRoot || head.attachShadow));
  }
  return shadowDomIsSupported;
}
function _getShadowRoot(element) {
  if (_supportsShadowDom()) {
    let rootNode = element.getRootNode ? element.getRootNode() : null;
    if (typeof ShadowRoot < "u" && ShadowRoot && rootNode instanceof ShadowRoot) return rootNode;
  }
  return null;
}
function _getFocusedElementPierceShadowDom() {
  let activeElement = typeof document < "u" && document ? document.activeElement : null;
  for (; activeElement && activeElement.shadowRoot; ) {
    let newActiveElement = activeElement.shadowRoot.activeElement;
    if (newActiveElement === activeElement) break;
    activeElement = newActiveElement;
  }
  return activeElement;
}
function _getEventTarget(event) {
  if (event.composedPath) try {
    return event.composedPath()[0];
  } catch {
  }
  return event.target;
}
function _isTestEnvironment() {
  return typeof __karma__ < "u" && !!__karma__ || typeof jasmine < "u" && !!jasmine || typeof jest < "u" && !!jest || typeof Mocha < "u" && !!Mocha;
}
var appsWithLoaders = /* @__PURE__ */ new WeakMap(), _CdkPrivateStyleLoader = (() => {
  class _CdkPrivateStyleLoader2 {
    _appRef;
    _injector = inject2(Injector);
    _environmentInjector = inject2(EnvironmentInjector);
    load(loader) {
      let appRef = this._appRef = this._appRef || this._injector.get(ApplicationRef), data = appsWithLoaders.get(appRef);
      data || (data = { loaders: /* @__PURE__ */ new Set(), refs: [] }, appsWithLoaders.set(appRef, data), appRef.onDestroy(() => {
        appsWithLoaders.get(appRef)?.refs.forEach((ref) => ref.destroy()), appsWithLoaders.delete(appRef);
      })), data.loaders.has(loader) || (data.loaders.add(loader), data.refs.push(createComponent(loader, { environmentInjector: this._environmentInjector })));
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || _CdkPrivateStyleLoader2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: _CdkPrivateStyleLoader2, factory: _CdkPrivateStyleLoader2.\u0275fac });
  }
  return _CdkPrivateStyleLoader2;
})();
function coerceCssPixelValue(value) {
  return value == null ? "" : typeof value == "string" ? value : `${value}px`;
}
function coerceArray(value) {
  return Array.isArray(value) ? value : [value];
}
function coerceElement(elementOrRef) {
  return elementOrRef instanceof ElementRef ? elementOrRef.nativeElement : elementOrRef;
}
var scrollBehaviorSupported;
function supportsScrollBehavior() {
  if (scrollBehaviorSupported == null) {
    if (typeof document != "object" || !document || typeof Element != "function" || !Element) return scrollBehaviorSupported = false, scrollBehaviorSupported;
    if (document.documentElement?.style && "scrollBehavior" in document.documentElement.style) scrollBehaviorSupported = true;
    else {
      let scrollToFunction = Element.prototype.scrollTo;
      scrollToFunction ? scrollBehaviorSupported = !/\{\s*\[native code\]\s*\}/.test(scrollToFunction.toString()) : scrollBehaviorSupported = false;
    }
  }
  return scrollBehaviorSupported;
}
var DEFAULT_SCROLL_TIME = 20, ScrollDispatcher = (() => {
  class ScrollDispatcher2 {
    _ngZone = inject2(NgZone);
    _platform = inject2(Platform);
    _renderer = inject2(RendererFactory2).createRenderer(null, null);
    _cleanupGlobalListener;
    _scrolled = new Subject();
    _scrolledCount = 0;
    scrollContainers = /* @__PURE__ */ new Map();
    register(target) {
      this.scrollContainers.has(target) || this.scrollContainers.set(target, target.elementScrolled().subscribe(() => this._scrolled.next(target)));
    }
    deregister(target) {
      let ref = this.scrollContainers.get(target);
      ref && (ref.unsubscribe(), this.scrollContainers.delete(target));
    }
    scrolled(auditTimeInMs = DEFAULT_SCROLL_TIME) {
      return this._platform.isBrowser ? new Observable((observer) => {
        this._cleanupGlobalListener || (this._cleanupGlobalListener = this._ngZone.runOutsideAngular(() => this._renderer.listen("document", "scroll", () => this._scrolled.next())));
        let subscription = auditTimeInMs > 0 ? this._scrolled.pipe(auditTime(auditTimeInMs)).subscribe(observer) : this._scrolled.subscribe(observer);
        return this._scrolledCount++, () => {
          subscription.unsubscribe(), this._scrolledCount--, this._scrolledCount || (this._cleanupGlobalListener?.(), this._cleanupGlobalListener = void 0);
        };
      }) : of();
    }
    ngOnDestroy() {
      this._cleanupGlobalListener?.(), this._cleanupGlobalListener = void 0, this.scrollContainers.forEach((_, container) => this.deregister(container)), this._scrolled.complete();
    }
    ancestorScrolled(elementOrElementRef, auditTimeInMs) {
      let ancestors = this.getAncestorScrollContainers(elementOrElementRef);
      return this.scrolled(auditTimeInMs).pipe(filter((target) => !target || ancestors.indexOf(target) > -1));
    }
    getAncestorScrollContainers(elementOrElementRef) {
      let scrollingContainers = [];
      return this.scrollContainers.forEach((_, target) => {
        this._targetContainsElement(target, elementOrElementRef) && scrollingContainers.push(target);
      }), scrollingContainers;
    }
    _targetContainsElement(scrollable, elementOrElementRef) {
      let element = coerceElement(elementOrElementRef), targetElement = scrollable.getElementRef().nativeElement;
      do
        if (element == targetElement) return true;
      while (element = element.parentElement);
      return false;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ScrollDispatcher2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: ScrollDispatcher2, factory: ScrollDispatcher2.\u0275fac });
  }
  return ScrollDispatcher2;
})();
var DEFAULT_RESIZE_TIME = 20, ViewportRuler = (() => {
  class ViewportRuler2 {
    _platform = inject2(Platform);
    _listeners;
    _viewportSize = null;
    _change = new Subject();
    _document = inject2(DOCUMENT);
    constructor() {
      let ngZone = inject2(NgZone), renderer = inject2(RendererFactory2).createRenderer(null, null);
      ngZone.runOutsideAngular(() => {
        if (this._platform.isBrowser) {
          let changeListener = (event) => this._change.next(event);
          this._listeners = [renderer.listen("window", "resize", changeListener), renderer.listen("window", "orientationchange", changeListener)];
        }
        this.change().subscribe(() => this._viewportSize = null);
      });
    }
    ngOnDestroy() {
      this._listeners?.forEach((cleanup) => cleanup()), this._change.complete();
    }
    getViewportSize() {
      this._viewportSize || this._updateViewportSize();
      let output2 = { width: this._viewportSize.width, height: this._viewportSize.height };
      return this._platform.isBrowser || (this._viewportSize = null), output2;
    }
    getViewportRect() {
      let scrollPosition = this.getViewportScrollPosition(), { width, height } = this.getViewportSize();
      return { top: scrollPosition.top, left: scrollPosition.left, bottom: scrollPosition.top + height, right: scrollPosition.left + width, height, width };
    }
    getViewportScrollPosition() {
      if (!this._platform.isBrowser) return { top: 0, left: 0 };
      let document2 = this._document, window3 = this._getWindow(), documentElement = document2.documentElement, documentRect = documentElement.getBoundingClientRect(), top = -documentRect.top || document2.body?.scrollTop || window3.scrollY || documentElement.scrollTop || 0, left = -documentRect.left || document2.body?.scrollLeft || window3.scrollX || documentElement.scrollLeft || 0;
      return { top, left };
    }
    change(throttleTime = DEFAULT_RESIZE_TIME) {
      return throttleTime > 0 ? this._change.pipe(auditTime(throttleTime)) : this._change;
    }
    _getWindow() {
      return this._document.defaultView || window;
    }
    _updateViewportSize() {
      let window3 = this._getWindow();
      this._viewportSize = this._platform.isBrowser ? { width: window3.innerWidth, height: window3.innerHeight } : { width: 0, height: 0 };
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ViewportRuler2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: ViewportRuler2, factory: ViewportRuler2.\u0275fac });
  }
  return ViewportRuler2;
})();
var counters = /* @__PURE__ */ new Map(), _IdGenerator = class __IdGenerator {
  _appId = inject2(APP_ID);
  static _infix = `a${Math.floor(Math.random() * 1e5).toString()}`;
  getId(prefix, randomize = false) {
    this._appId !== "ng" && (prefix += this._appId);
    let count = counters.get(prefix);
    return count === void 0 ? count = 0 : count++, counters.set(prefix, count), `${prefix}${randomize ? __IdGenerator._infix + "-" : ""}${count}`;
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || __IdGenerator)();
  };
  static \u0275prov = \u0275\u0275defineService({ token: __IdGenerator, factory: __IdGenerator.\u0275fac });
};
var Portal = class {
  _attachedHost = null;
  attach(host) {
    return this._attachedHost = host, host.attach(this);
  }
  detach() {
    let host = this._attachedHost;
    host != null && (this._attachedHost = null, host.detach());
  }
  get isAttached() {
    return this._attachedHost != null;
  }
  setAttachedHost(host) {
    this._attachedHost = host;
  }
}, ComponentPortal = class extends Portal {
  component;
  viewContainerRef;
  injector;
  projectableNodes;
  bindings;
  directives;
  constructor(component, viewContainerRef, injector, projectableNodes, bindings, directives) {
    super(), this.component = component, this.viewContainerRef = viewContainerRef, this.injector = injector, this.projectableNodes = projectableNodes, this.bindings = bindings || null, this.directives = directives || null;
  }
}, TemplatePortal = class extends Portal {
  templateRef;
  viewContainerRef;
  context;
  injector;
  constructor(templateRef, viewContainerRef, context3, injector) {
    super(), this.templateRef = templateRef, this.viewContainerRef = viewContainerRef, this.context = context3, this.injector = injector;
  }
  get origin() {
    return this.templateRef.elementRef;
  }
  attach(host, context3 = this.context) {
    return this.context = context3, super.attach(host);
  }
  detach() {
    return this.context = void 0, super.detach();
  }
}, DomPortal = class extends Portal {
  element;
  constructor(element) {
    super(), this.element = element instanceof ElementRef ? element.nativeElement : element;
  }
}, BasePortalOutlet = class {
  _attachedPortal = null;
  _disposeFn = null;
  _isDisposed = false;
  hasAttached() {
    return !!this._attachedPortal;
  }
  attach(portal) {
    if (portal instanceof ComponentPortal) return this._attachedPortal = portal, this.attachComponentPortal(portal);
    if (portal instanceof TemplatePortal) return this._attachedPortal = portal, this.attachTemplatePortal(portal);
    if (this.attachDomPortal && portal instanceof DomPortal) return this._attachedPortal = portal, this.attachDomPortal(portal);
  }
  attachDomPortal = null;
  detach() {
    this._attachedPortal && (this._attachedPortal.setAttachedHost(null), this._attachedPortal = null), this._invokeDisposeFn();
  }
  dispose() {
    this.hasAttached() && this.detach(), this._invokeDisposeFn(), this._isDisposed = true;
  }
  setDisposeFn(fn) {
    this._disposeFn = fn;
  }
  _invokeDisposeFn() {
    this._disposeFn && (this._disposeFn(), this._disposeFn = null);
  }
}, DomPortalOutlet = class extends BasePortalOutlet {
  outletElement;
  _appRef;
  _defaultInjector;
  constructor(outletElement, _appRef, _defaultInjector) {
    super(), this.outletElement = outletElement, this._appRef = _appRef, this._defaultInjector = _defaultInjector;
  }
  attachComponentPortal(portal) {
    let componentRef;
    if (portal.viewContainerRef) {
      let injector = portal.injector || portal.viewContainerRef.injector, ngModuleRef = injector.get(NgModuleRef$1, null, { optional: true }) || void 0;
      componentRef = portal.viewContainerRef.createComponent(portal.component, { index: portal.viewContainerRef.length, injector, ngModuleRef, projectableNodes: portal.projectableNodes || void 0, bindings: portal.bindings || void 0, directives: portal.directives || void 0 }), this.setDisposeFn(() => componentRef.destroy());
    } else {
      let appRef = this._appRef, elementInjector = portal.injector || this._defaultInjector || Injector.NULL, environmentInjector = elementInjector.get(EnvironmentInjector, appRef.injector);
      componentRef = createComponent(portal.component, { elementInjector, environmentInjector, projectableNodes: portal.projectableNodes || void 0, bindings: portal.bindings || void 0, directives: portal.directives || void 0 }), appRef.attachView(componentRef.hostView), this.setDisposeFn(() => {
        appRef.viewCount > 0 && appRef.detachView(componentRef.hostView), componentRef.destroy();
      });
    }
    return this.outletElement.appendChild(this._getComponentRootNode(componentRef)), this._attachedPortal = portal, componentRef;
  }
  attachTemplatePortal(portal) {
    let viewContainer = portal.viewContainerRef, viewRef = viewContainer.createEmbeddedView(portal.templateRef, portal.context, { injector: portal.injector });
    return viewRef.rootNodes.forEach((rootNode) => this.outletElement.appendChild(rootNode)), viewRef.detectChanges(), this.setDisposeFn(() => {
      let index = viewContainer.indexOf(viewRef);
      index !== -1 && viewContainer.remove(index);
    }), this._attachedPortal = portal, viewRef;
  }
  attachDomPortal = (portal) => {
    let element = portal.element;
    element.parentNode;
    let anchorNode = this.outletElement.ownerDocument.createComment("dom-portal");
    element.parentNode.insertBefore(anchorNode, element), this.outletElement.appendChild(element), this._attachedPortal = portal, super.setDisposeFn(() => {
      anchorNode.parentNode && anchorNode.parentNode.replaceChild(element, anchorNode);
    });
  };
  dispose() {
    super.dispose(), this.outletElement.remove();
  }
  _getComponentRootNode(componentRef) {
    return componentRef.hostView.rootNodes[0];
  }
};
var CdkPortalOutlet = (() => {
  class CdkPortalOutlet2 extends BasePortalOutlet {
    _moduleRef = inject2(NgModuleRef$1, { optional: true });
    _document = inject2(DOCUMENT);
    _viewContainerRef = inject2(ViewContainerRef);
    _isInitialized = false;
    _attachedRef = null;
    get portal() {
      return this._attachedPortal;
    }
    set portal(portal) {
      this.hasAttached() && !portal && !this._isInitialized || (this.hasAttached() && super.detach(), portal && super.attach(portal), this._attachedPortal = portal || null);
    }
    attached = new EventEmitter();
    get attachedRef() {
      return this._attachedRef;
    }
    ngOnInit() {
      this._isInitialized = true;
    }
    ngOnDestroy() {
      super.dispose(), this._attachedRef = this._attachedPortal = null;
    }
    attachComponentPortal(portal) {
      portal.setAttachedHost(this);
      let viewContainerRef = portal.viewContainerRef != null ? portal.viewContainerRef : this._viewContainerRef, ref = viewContainerRef.createComponent(portal.component, { index: viewContainerRef.length, injector: portal.injector || viewContainerRef.injector, projectableNodes: portal.projectableNodes || void 0, ngModuleRef: this._moduleRef || void 0, bindings: portal.bindings || void 0, directives: portal.directives || void 0 });
      return viewContainerRef !== this._viewContainerRef && this._getRootNode().appendChild(ref.hostView.rootNodes[0]), super.setDisposeFn(() => ref.destroy()), this._attachedPortal = portal, this._attachedRef = ref, this.attached.emit(ref), ref;
    }
    attachTemplatePortal(portal) {
      portal.setAttachedHost(this);
      let viewRef = this._viewContainerRef.createEmbeddedView(portal.templateRef, portal.context, { injector: portal.injector });
      return super.setDisposeFn(() => this._viewContainerRef.clear()), this._attachedPortal = portal, this._attachedRef = viewRef, this.attached.emit(viewRef), viewRef;
    }
    attachDomPortal = (portal) => {
      let element = portal.element;
      element.parentNode;
      let anchorNode = this._document.createComment("dom-portal");
      portal.setAttachedHost(this), element.parentNode.insertBefore(anchorNode, element), this._getRootNode().appendChild(element), this._attachedPortal = portal, super.setDisposeFn(() => {
        anchorNode.parentNode && anchorNode.parentNode.replaceChild(element, anchorNode);
      });
    };
    _getRootNode() {
      let nativeElement = this._viewContainerRef.element.nativeElement;
      return nativeElement.nodeType === nativeElement.ELEMENT_NODE ? nativeElement : nativeElement.parentNode;
    }
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275CdkPortalOutlet_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275CdkPortalOutlet_BaseFactory || (\u0275CdkPortalOutlet_BaseFactory = \u0275\u0275getInheritedFactory(CdkPortalOutlet2)))(__ngFactoryType__ || CdkPortalOutlet2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: CdkPortalOutlet2, selectors: [["", "cdkPortalOutlet", ""]], inputs: { portal: [0, "cdkPortalOutlet", "portal"] }, outputs: { attached: "attached" }, exportAs: ["cdkPortalOutlet"], features: [\u0275\u0275InheritDefinitionFeature] });
  }
  return CdkPortalOutlet2;
})();
function hasModifierKey(event, ...modifiers) {
  return modifiers.length ? modifiers.some((modifier) => event[modifier]) : event.altKey || event.shiftKey || event.ctrlKey || event.metaKey;
}
var scrollBehaviorSupported2 = supportsScrollBehavior();
function createBlockScrollStrategy(injector) {
  return new BlockScrollStrategy(injector.get(ViewportRuler), injector.get(DOCUMENT));
}
var BlockScrollStrategy = class {
  _viewportRuler;
  _previousHTMLStyles = { top: "", left: "" };
  _previousScrollPosition;
  _isEnabled = false;
  _document;
  constructor(_viewportRuler, document2) {
    this._viewportRuler = _viewportRuler, this._document = document2;
  }
  attach() {
  }
  enable() {
    if (this._canBeEnabled()) {
      let root = this._document.documentElement;
      this._previousScrollPosition = this._viewportRuler.getViewportScrollPosition(), this._previousHTMLStyles.left = root.style.left || "", this._previousHTMLStyles.top = root.style.top || "", root.style.left = coerceCssPixelValue(-this._previousScrollPosition.left), root.style.top = coerceCssPixelValue(-this._previousScrollPosition.top), root.classList.add("cdk-global-scrollblock"), this._isEnabled = true;
    }
  }
  disable() {
    if (this._isEnabled) {
      let html = this._document.documentElement, body = this._document.body, htmlStyle = html.style, bodyStyle = body.style, previousHtmlScrollBehavior = htmlStyle.scrollBehavior || "", previousBodyScrollBehavior = bodyStyle.scrollBehavior || "";
      this._isEnabled = false, htmlStyle.left = this._previousHTMLStyles.left, htmlStyle.top = this._previousHTMLStyles.top, html.classList.remove("cdk-global-scrollblock"), scrollBehaviorSupported2 && (htmlStyle.scrollBehavior = bodyStyle.scrollBehavior = "auto"), window.scroll(this._previousScrollPosition.left, this._previousScrollPosition.top), scrollBehaviorSupported2 && (htmlStyle.scrollBehavior = previousHtmlScrollBehavior, bodyStyle.scrollBehavior = previousBodyScrollBehavior);
    }
  }
  _canBeEnabled() {
    if (this._document.documentElement.classList.contains("cdk-global-scrollblock") || this._isEnabled) return false;
    let rootElement = this._document.documentElement, viewport = this._viewportRuler.getViewportSize();
    return rootElement.scrollHeight > viewport.height || rootElement.scrollWidth > viewport.width;
  }
};
function createCloseScrollStrategy(injector, config2) {
  return new CloseScrollStrategy(injector.get(ScrollDispatcher), injector.get(NgZone), injector.get(ViewportRuler), config2);
}
var CloseScrollStrategy = class {
  _scrollDispatcher;
  _ngZone;
  _viewportRuler;
  _config;
  _scrollSubscription = null;
  _overlayRef;
  _initialScrollPosition;
  constructor(_scrollDispatcher, _ngZone, _viewportRuler, _config) {
    this._scrollDispatcher = _scrollDispatcher, this._ngZone = _ngZone, this._viewportRuler = _viewportRuler, this._config = _config;
  }
  attach(overlayRef) {
    this._overlayRef, this._overlayRef = overlayRef;
  }
  enable() {
    if (this._scrollSubscription) return;
    let stream = this._scrollDispatcher.scrolled(0).pipe(filter((scrollable) => !scrollable || !this._overlayRef.overlayElement.contains(scrollable.getElementRef().nativeElement)));
    this._config && this._config.threshold && this._config.threshold > 1 ? (this._initialScrollPosition = this._viewportRuler.getViewportScrollPosition().top, this._scrollSubscription = stream.subscribe(() => {
      let scrollPosition = this._viewportRuler.getViewportScrollPosition().top;
      Math.abs(scrollPosition - this._initialScrollPosition) > this._config.threshold ? this._detach() : this._overlayRef.updatePosition();
    })) : this._scrollSubscription = stream.subscribe(this._detach);
  }
  disable() {
    this._scrollSubscription && (this._scrollSubscription.unsubscribe(), this._scrollSubscription = null);
  }
  detach() {
    this.disable(), this._overlayRef = null;
  }
  _detach = () => {
    this.disable(), this._overlayRef.hasAttached() && this._ngZone.run(() => this._overlayRef.detach());
  };
};
var NoopScrollStrategy = class {
  enable() {
  }
  disable() {
  }
  attach() {
  }
};
function isElementScrolledOutsideView(element, scrollContainers) {
  return scrollContainers.some((containerBounds) => {
    let outsideAbove = element.bottom < containerBounds.top, outsideBelow = element.top > containerBounds.bottom, outsideLeft = element.right < containerBounds.left, outsideRight = element.left > containerBounds.right;
    return outsideAbove || outsideBelow || outsideLeft || outsideRight;
  });
}
function isElementClippedByScrolling(element, scrollContainers) {
  return scrollContainers.some((scrollContainerRect) => {
    let clippedAbove = element.top < scrollContainerRect.top, clippedBelow = element.bottom > scrollContainerRect.bottom, clippedLeft = element.left < scrollContainerRect.left, clippedRight = element.right > scrollContainerRect.right;
    return clippedAbove || clippedBelow || clippedLeft || clippedRight;
  });
}
function createRepositionScrollStrategy(injector, config2) {
  return new RepositionScrollStrategy(injector.get(ScrollDispatcher), injector.get(ViewportRuler), injector.get(NgZone), config2);
}
var RepositionScrollStrategy = class {
  _scrollDispatcher;
  _viewportRuler;
  _ngZone;
  _config;
  _scrollSubscription = null;
  _overlayRef;
  constructor(_scrollDispatcher, _viewportRuler, _ngZone, _config) {
    this._scrollDispatcher = _scrollDispatcher, this._viewportRuler = _viewportRuler, this._ngZone = _ngZone, this._config = _config;
  }
  attach(overlayRef) {
    this._overlayRef, this._overlayRef = overlayRef;
  }
  enable() {
    if (!this._scrollSubscription) {
      let throttle = this._config ? this._config.scrollThrottle : 0;
      this._scrollSubscription = this._scrollDispatcher.scrolled(throttle).subscribe(() => {
        if (this._overlayRef.updatePosition(), this._config && this._config.autoClose) {
          let overlayRect = this._overlayRef.overlayElement.getBoundingClientRect(), { width, height } = this._viewportRuler.getViewportSize();
          isElementScrolledOutsideView(overlayRect, [{ width, height, bottom: height, right: width, top: 0, left: 0 }]) && (this.disable(), this._ngZone.run(() => this._overlayRef.detach()));
        }
      });
    }
  }
  disable() {
    this._scrollSubscription && (this._scrollSubscription.unsubscribe(), this._scrollSubscription = null);
  }
  detach() {
    this.disable(), this._overlayRef = null;
  }
}, ScrollStrategyOptions = (() => {
  class ScrollStrategyOptions2 {
    _injector = inject2(Injector);
    noop = () => new NoopScrollStrategy();
    close = (config2) => createCloseScrollStrategy(this._injector, config2);
    block = () => createBlockScrollStrategy(this._injector);
    reposition = (config2) => createRepositionScrollStrategy(this._injector, config2);
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || ScrollStrategyOptions2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: ScrollStrategyOptions2, factory: ScrollStrategyOptions2.\u0275fac });
  }
  return ScrollStrategyOptions2;
})(), OverlayConfig = class {
  positionStrategy;
  scrollStrategy = new NoopScrollStrategy();
  panelClass = "";
  hasBackdrop = false;
  backdropClass = "cdk-overlay-dark-backdrop";
  disableAnimations;
  width;
  height;
  minWidth;
  minHeight;
  maxWidth;
  maxHeight;
  direction;
  disposeOnNavigation = false;
  usePopover;
  eventPredicate;
  constructor(config2) {
    if (config2) {
      let configKeys = Object.keys(config2);
      for (let key of configKeys) config2[key] !== void 0 && (this[key] = config2[key]);
    }
  }
};
var ConnectedOverlayPositionChange = class {
  connectionPair;
  scrollableViewProperties;
  constructor(connectionPair, scrollableViewProperties) {
    this.connectionPair = connectionPair, this.scrollableViewProperties = scrollableViewProperties;
  }
};
var BaseOverlayDispatcher = (() => {
  class BaseOverlayDispatcher2 {
    _attachedOverlays = [];
    _document = inject2(DOCUMENT);
    _isAttached = false;
    ngOnDestroy() {
      this.detach();
    }
    add(overlayRef) {
      this.remove(overlayRef), this._attachedOverlays.push(overlayRef);
    }
    remove(overlayRef) {
      let index = this._attachedOverlays.indexOf(overlayRef);
      index > -1 && this._attachedOverlays.splice(index, 1), this._attachedOverlays.length === 0 && this.detach();
    }
    canReceiveEvent(overlayRef, event, stream) {
      return stream.observers.length < 1 ? false : overlayRef.eventPredicate ? overlayRef.eventPredicate(event) : true;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BaseOverlayDispatcher2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: BaseOverlayDispatcher2, factory: BaseOverlayDispatcher2.\u0275fac });
  }
  return BaseOverlayDispatcher2;
})(), OverlayKeyboardDispatcher = (() => {
  class OverlayKeyboardDispatcher2 extends BaseOverlayDispatcher {
    _ngZone = inject2(NgZone);
    _renderer = inject2(RendererFactory2).createRenderer(null, null);
    _cleanupKeydown;
    add(overlayRef) {
      super.add(overlayRef), this._isAttached || (this._ngZone.runOutsideAngular(() => {
        this._cleanupKeydown = this._renderer.listen("body", "keydown", this._keydownListener);
      }), this._isAttached = true);
    }
    detach() {
      this._isAttached && (this._cleanupKeydown?.(), this._isAttached = false);
    }
    _keydownListener = (event) => {
      let overlays = this._attachedOverlays;
      for (let i = overlays.length - 1; i > -1; i--) {
        let overlayRef = overlays[i];
        if (this.canReceiveEvent(overlayRef, event, overlayRef._keydownEvents)) {
          this._ngZone.run(() => overlayRef._keydownEvents.next(event));
          break;
        }
      }
    };
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || OverlayKeyboardDispatcher2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: OverlayKeyboardDispatcher2, factory: OverlayKeyboardDispatcher2.\u0275fac });
  }
  return OverlayKeyboardDispatcher2;
})(), OverlayOutsideClickDispatcher = (() => {
  class OverlayOutsideClickDispatcher2 extends BaseOverlayDispatcher {
    _platform = inject2(Platform);
    _ngZone = inject2(NgZone);
    _renderer = inject2(RendererFactory2).createRenderer(null, null);
    _cursorOriginalValue;
    _cursorStyleIsSet = false;
    _pointerDownEventTarget = null;
    _cleanups;
    add(overlayRef) {
      if (super.add(overlayRef), !this._isAttached) {
        let body = this._document.body, eventOptions = { capture: true }, renderer = this._renderer;
        this._cleanups = this._ngZone.runOutsideAngular(() => [renderer.listen(body, "pointerdown", this._pointerDownListener, eventOptions), renderer.listen(body, "click", this._clickListener, eventOptions), renderer.listen(body, "auxclick", this._clickListener, eventOptions), renderer.listen(body, "contextmenu", this._clickListener, eventOptions)]), this._platform.IOS && !this._cursorStyleIsSet && (this._cursorOriginalValue = body.style.cursor, body.style.cursor = "pointer", this._cursorStyleIsSet = true), this._isAttached = true;
      }
    }
    detach() {
      this._isAttached && (this._cleanups?.forEach((cleanup) => cleanup()), this._cleanups = void 0, this._platform.IOS && this._cursorStyleIsSet && (this._document.body.style.cursor = this._cursorOriginalValue, this._cursorStyleIsSet = false), this._isAttached = false);
    }
    _pointerDownListener = (event) => {
      this._pointerDownEventTarget = _getEventTarget(event);
    };
    _clickListener = (event) => {
      let target = _getEventTarget(event), origin = event.type === "click" && this._pointerDownEventTarget ? this._pointerDownEventTarget : target;
      this._pointerDownEventTarget = null;
      let overlays = this._attachedOverlays.slice();
      for (let i = overlays.length - 1; i > -1; i--) {
        let overlayRef = overlays[i], outsidePointerEvents = overlayRef._outsidePointerEvents;
        if (!(!overlayRef.hasAttached() || !this.canReceiveEvent(overlayRef, event, outsidePointerEvents))) {
          if (containsPierceShadowDom(overlayRef.overlayElement, target) || containsPierceShadowDom(overlayRef.overlayElement, origin)) break;
          this._ngZone ? this._ngZone.run(() => outsidePointerEvents.next(event)) : outsidePointerEvents.next(event);
        }
      }
    };
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || OverlayOutsideClickDispatcher2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: OverlayOutsideClickDispatcher2, factory: OverlayOutsideClickDispatcher2.\u0275fac });
  }
  return OverlayOutsideClickDispatcher2;
})();
function containsPierceShadowDom(parent, child) {
  let supportsShadowRoot = typeof ShadowRoot < "u" && ShadowRoot, current = child;
  for (; current; ) {
    if (current === parent) return true;
    current = supportsShadowRoot && current instanceof ShadowRoot ? current.host : current.parentNode;
  }
  return false;
}
var _CdkOverlayStyleLoader = (() => {
  class _CdkOverlayStyleLoader2 {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || _CdkOverlayStyleLoader2)();
    };
    static \u0275cmp = \u0275\u0275defineComponent({ type: _CdkOverlayStyleLoader2, selectors: [["ng-component"]], hostAttrs: ["cdk-overlay-style-loader", ""], decls: 0, vars: 0, template: function(rf, ctx) {
    }, styles: [`.cdk-overlay-container, .cdk-global-overlay-wrapper {
  pointer-events: none;
  top: 0;
  left: 0;
  height: 100%;
  width: 100%;
}

.cdk-overlay-container {
  position: fixed;
}
@layer cdk-overlay {
  .cdk-overlay-container {
    z-index: 1000;
  }
}
.cdk-overlay-container:empty {
  display: none;
}

.cdk-global-overlay-wrapper {
  display: flex;
  position: absolute;
}
@layer cdk-overlay {
  .cdk-global-overlay-wrapper {
    z-index: 1000;
  }
}

.cdk-overlay-pane {
  position: absolute;
  pointer-events: auto;
  box-sizing: border-box;
  display: flex;
  max-width: 100%;
  max-height: 100%;
}
@layer cdk-overlay {
  .cdk-overlay-pane {
    z-index: 1000;
  }
}

.cdk-overlay-backdrop {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
  opacity: 0;
  touch-action: manipulation;
}
@layer cdk-overlay {
  .cdk-overlay-backdrop {
    z-index: 1000;
    transition: opacity 400ms cubic-bezier(0.25, 0.8, 0.25, 1);
  }
}
@media (prefers-reduced-motion) {
  .cdk-overlay-backdrop {
    transition-duration: 1ms;
  }
}

.cdk-overlay-backdrop-showing {
  opacity: 1;
}
@media (forced-colors: active) {
  .cdk-overlay-backdrop-showing {
    opacity: 0.6;
  }
}

@layer cdk-overlay {
  .cdk-overlay-dark-backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
}

.cdk-overlay-transparent-backdrop {
  transition: visibility 1ms linear, opacity 1ms linear;
  visibility: hidden;
  opacity: 1;
}
.cdk-overlay-transparent-backdrop.cdk-overlay-backdrop-showing, .cdk-high-contrast-active .cdk-overlay-transparent-backdrop {
  opacity: 0;
  visibility: visible;
}

.cdk-overlay-backdrop-noop-animation {
  transition: none;
}

.cdk-overlay-connected-position-bounding-box {
  position: absolute;
  display: flex;
  flex-direction: column;
  min-width: 1px;
  min-height: 1px;
}
@layer cdk-overlay {
  .cdk-overlay-connected-position-bounding-box {
    z-index: 1000;
  }
}

.cdk-global-scrollblock {
  position: fixed;
  width: 100%;
  overflow-y: scroll;
}

.cdk-overlay-popover {
  background: none;
  border: none;
  padding: 0;
  outline: 0;
  overflow: visible;
  position: fixed;
  pointer-events: none;
  white-space: normal;
  color: inherit;
  text-decoration: none;
  width: 100%;
  height: 100%;
  inset: auto;
  top: 0;
  left: 0;
}
.cdk-overlay-popover::backdrop {
  display: none;
}
.cdk-overlay-popover .cdk-overlay-backdrop {
  position: fixed;
  z-index: auto;
}
`], encapsulation: 2 });
  }
  return _CdkOverlayStyleLoader2;
})(), OverlayContainer = (() => {
  class OverlayContainer2 {
    _platform = inject2(Platform);
    _containerElement;
    _document = inject2(DOCUMENT);
    _styleLoader = inject2(_CdkPrivateStyleLoader);
    ngOnDestroy() {
      this._containerElement?.remove();
    }
    getContainerElement() {
      return this._loadStyles(), this._containerElement || this._createContainer(), this._containerElement;
    }
    _createContainer() {
      let containerClass = "cdk-overlay-container";
      if (this._platform.isBrowser || _isTestEnvironment()) {
        let oppositePlatformContainers = this._document.querySelectorAll(`.${containerClass}[platform="server"], .${containerClass}[platform="test"]`);
        for (let i = 0; i < oppositePlatformContainers.length; i++) oppositePlatformContainers[i].remove();
      }
      let container = this._document.createElement("div");
      container.classList.add(containerClass), _isTestEnvironment() ? container.setAttribute("platform", "test") : this._platform.isBrowser || container.setAttribute("platform", "server"), this._document.body.appendChild(container), this._containerElement = container;
    }
    _loadStyles() {
      this._styleLoader.load(_CdkOverlayStyleLoader);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || OverlayContainer2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: OverlayContainer2, factory: OverlayContainer2.\u0275fac });
  }
  return OverlayContainer2;
})(), BackdropRef = class {
  _renderer;
  _ngZone;
  element;
  _cleanupClick;
  _cleanupTransitionEnd;
  _fallbackTimeout;
  constructor(document2, _renderer, _ngZone, onClick) {
    this._renderer = _renderer, this._ngZone = _ngZone, this.element = document2.createElement("div"), this.element.classList.add("cdk-overlay-backdrop"), this._cleanupClick = _renderer.listen(this.element, "click", onClick);
  }
  detach() {
    this._ngZone.runOutsideAngular(() => {
      let element = this.element;
      clearTimeout(this._fallbackTimeout), this._cleanupTransitionEnd?.(), this._cleanupTransitionEnd = this._renderer.listen(element, "transitionend", this.dispose), this._fallbackTimeout = setTimeout(this.dispose, 500), element.style.pointerEvents = "none", element.classList.remove("cdk-overlay-backdrop-showing");
    });
  }
  dispose = () => {
    clearTimeout(this._fallbackTimeout), this._cleanupClick?.(), this._cleanupTransitionEnd?.(), this._cleanupClick = this._cleanupTransitionEnd = this._fallbackTimeout = void 0, this.element.remove();
  };
};
function isElement(value) {
  return value && value.nodeType === 1;
}
var attachedOverlays = /* @__PURE__ */ new Set(), OverlayRef = class {
  _portalOutlet;
  _host;
  _pane;
  _config;
  _ngZone;
  _keyboardDispatcher;
  _document;
  _location;
  _outsideClickDispatcher;
  _animationsDisabled;
  _injector;
  _renderer;
  _backdropClick = new Subject();
  _attachments = new Subject();
  _detachments = new Subject();
  _positionStrategy;
  _scrollStrategy;
  _locationChanges = Subscription.EMPTY;
  _backdropRef = null;
  _detachContentMutationObserver;
  _detachContentAfterRenderRef;
  _disposed = false;
  _previousHostParent;
  _keydownEvents = new Subject();
  _outsidePointerEvents = new Subject();
  _afterNextRenderRef;
  constructor(_portalOutlet, _host, _pane, _config, _ngZone, _keyboardDispatcher, _document2, _location, _outsideClickDispatcher, _animationsDisabled = false, _injector, _renderer) {
    this._portalOutlet = _portalOutlet, this._host = _host, this._pane = _pane, this._config = _config, this._ngZone = _ngZone, this._keyboardDispatcher = _keyboardDispatcher, this._document = _document2, this._location = _location, this._outsideClickDispatcher = _outsideClickDispatcher, this._animationsDisabled = _animationsDisabled, this._injector = _injector, this._renderer = _renderer, _config.scrollStrategy && (this._scrollStrategy = _config.scrollStrategy, this._scrollStrategy.attach(this)), this._positionStrategy = _config.positionStrategy;
  }
  get overlayElement() {
    return this._pane;
  }
  get backdropElement() {
    return this._backdropRef?.element || null;
  }
  get hostElement() {
    return this._host;
  }
  get eventPredicate() {
    return this._config?.eventPredicate || null;
  }
  attach(portal) {
    if (this._disposed) return null;
    this._attachHost();
    let attachResult = this._portalOutlet.attach(portal);
    return this._positionStrategy?.attach(this), this._updateStackingOrder(), this._updateElementSize(), this._updateElementDirection(), attachedOverlays.add(this), this._scrollStrategy && this._scrollStrategy.enable(), this._afterNextRenderRef?.destroy(), this._afterNextRenderRef = afterNextRender(() => {
      this.hasAttached() && this.updatePosition();
    }, { injector: this._injector }), this._togglePointerEvents(true), this._config.hasBackdrop && this._attachBackdrop(), this._config.panelClass && this._toggleClasses(this._pane, this._config.panelClass, true), this._attachments.next(), this._completeDetachContent(), this._keyboardDispatcher.add(this), this._config.disposeOnNavigation && (this._locationChanges = this._location.subscribe(() => this.dispose())), this._outsideClickDispatcher.add(this), typeof attachResult?.onDestroy == "function" && attachResult.onDestroy(() => {
      this.hasAttached() && this._ngZone.runOutsideAngular(() => Promise.resolve().then(() => this.detach()));
    }), attachResult;
  }
  detach() {
    if (!this.hasAttached()) return;
    this.detachBackdrop(), this._togglePointerEvents(false), this._positionStrategy && this._positionStrategy.detach && this._positionStrategy.detach(), this._scrollStrategy && this._scrollStrategy.disable();
    let detachmentResult = this._portalOutlet.detach();
    return this._detachments.next(), this._completeDetachContent(), this._keyboardDispatcher.remove(this), this._detachContentWhenEmpty(), this._locationChanges.unsubscribe(), this._outsideClickDispatcher.remove(this), attachedOverlays.delete(this), detachmentResult;
  }
  dispose() {
    if (this._disposed) return;
    let isAttached = this.hasAttached();
    this._positionStrategy && this._positionStrategy.dispose(), this._disposeScrollStrategy(), this._backdropRef?.dispose(), this._locationChanges.unsubscribe(), this._keyboardDispatcher.remove(this), this._portalOutlet.dispose(), this._attachments.complete(), this._backdropClick.complete(), this._keydownEvents.complete(), this._outsidePointerEvents.complete(), this._outsideClickDispatcher.remove(this), this._host?.remove(), this._afterNextRenderRef?.destroy(), this._previousHostParent = this._pane = this._host = this._backdropRef = null, isAttached && this._detachments.next(), this._detachments.complete(), this._completeDetachContent(), this._disposed = true, attachedOverlays.delete(this);
  }
  hasAttached() {
    return this._portalOutlet.hasAttached();
  }
  backdropClick() {
    return this._backdropClick;
  }
  attachments() {
    return this._attachments;
  }
  detachments() {
    return this._detachments;
  }
  keydownEvents() {
    return this._keydownEvents;
  }
  outsidePointerEvents() {
    return this._outsidePointerEvents;
  }
  getConfig() {
    return this._config;
  }
  updatePosition() {
    this._positionStrategy && this._positionStrategy.apply();
  }
  updatePositionStrategy(strategy) {
    strategy !== this._positionStrategy && (this._positionStrategy && this._positionStrategy.dispose(), this._positionStrategy = strategy, this.hasAttached() && (strategy.attach(this), this.updatePosition()));
  }
  updateSize(sizeConfig) {
    this._config = __spreadValues(__spreadValues({}, this._config), sizeConfig), this._updateElementSize();
  }
  setDirection(dir) {
    this._config = __spreadProps(__spreadValues({}, this._config), { direction: dir }), this._updateElementDirection();
  }
  addPanelClass(classes) {
    this._pane && this._toggleClasses(this._pane, classes, true);
  }
  removePanelClass(classes) {
    this._pane && this._toggleClasses(this._pane, classes, false);
  }
  getDirection() {
    let direction = this._config.direction;
    return direction ? typeof direction == "string" ? direction : direction.value : "ltr";
  }
  updateScrollStrategy(strategy) {
    strategy !== this._scrollStrategy && (this._disposeScrollStrategy(), this._scrollStrategy = strategy, this.hasAttached() && (strategy.attach(this), strategy.enable()));
  }
  _updateElementDirection() {
    this._host.setAttribute("dir", this.getDirection());
  }
  _updateElementSize() {
    if (!this._pane) return;
    let style = this._pane.style;
    style.width = coerceCssPixelValue(this._config.width), style.height = coerceCssPixelValue(this._config.height), style.minWidth = coerceCssPixelValue(this._config.minWidth), style.minHeight = coerceCssPixelValue(this._config.minHeight), style.maxWidth = coerceCssPixelValue(this._config.maxWidth), style.maxHeight = coerceCssPixelValue(this._config.maxHeight);
  }
  _togglePointerEvents(enablePointer) {
    this._pane.style.pointerEvents = enablePointer ? "" : "none";
  }
  _attachHost() {
    if (!this._host.parentElement) {
      let customInsertionPoint = this._config.usePopover ? this._positionStrategy?.getPopoverInsertionPoint?.() : null;
      isElement(customInsertionPoint) ? customInsertionPoint.after(this._host) : customInsertionPoint?.type === "parent" ? customInsertionPoint.element.appendChild(this._host) : this._previousHostParent?.appendChild(this._host);
    }
    if (this._config.usePopover) try {
      this._host.showPopover();
    } catch {
    }
  }
  _attachBackdrop() {
    let showingClass = "cdk-overlay-backdrop-showing";
    this._backdropRef?.dispose(), this._backdropRef = new BackdropRef(this._document, this._renderer, this._ngZone, (event) => {
      this._backdropClick.next(event);
    }), this._animationsDisabled && this._backdropRef.element.classList.add("cdk-overlay-backdrop-noop-animation"), this._config.backdropClass && this._toggleClasses(this._backdropRef.element, this._config.backdropClass, true), this._config.usePopover ? this._host.prepend(this._backdropRef.element) : this._host.parentElement.insertBefore(this._backdropRef.element, this._host), !this._animationsDisabled && typeof requestAnimationFrame < "u" ? this._ngZone.runOutsideAngular(() => {
      requestAnimationFrame(() => this._backdropRef?.element.classList.add(showingClass));
    }) : this._backdropRef.element.classList.add(showingClass);
  }
  _updateStackingOrder() {
    !this._config.usePopover && this._host.nextSibling && this._host.parentNode.appendChild(this._host);
  }
  detachBackdrop() {
    this._animationsDisabled ? (this._backdropRef?.dispose(), this._backdropRef = null) : this._backdropRef?.detach();
  }
  _toggleClasses(element, cssClasses, isAdd) {
    let classes = coerceArray(cssClasses || []).filter((c) => !!c);
    classes.length && (isAdd ? element.classList.add(...classes) : element.classList.remove(...classes));
  }
  _detachContentWhenEmpty() {
    let rethrow = false;
    try {
      this._detachContentAfterRenderRef = afterNextRender(() => {
        rethrow = true, this._detachContent();
      }, { injector: this._injector });
    } catch (e) {
      if (rethrow) throw e;
      this._detachContent();
    }
    globalThis.MutationObserver && this._pane && (this._detachContentMutationObserver ||= new globalThis.MutationObserver(() => {
      this._detachContent();
    }), this._detachContentMutationObserver.observe(this._pane, { childList: true }));
  }
  _detachContent() {
    (!this._pane || !this._host || this._pane.children.length === 0) && (this._pane && this._config.panelClass && this._toggleClasses(this._pane, this._config.panelClass, false), this._host && this._host.parentElement && (this._previousHostParent = this._host.parentElement, this._host.remove()), this._completeDetachContent());
  }
  _completeDetachContent() {
    this._detachContentAfterRenderRef?.destroy(), this._detachContentAfterRenderRef = void 0, this._detachContentMutationObserver?.disconnect();
  }
  _disposeScrollStrategy() {
    let scrollStrategy = this._scrollStrategy;
    scrollStrategy?.disable(), scrollStrategy?.detach?.();
  }
}, boundingBoxClass = "cdk-overlay-connected-position-bounding-box", cssUnitPattern = /([A-Za-z%]+)$/;
function createFlexibleConnectedPositionStrategy(injector, origin) {
  return new FlexibleConnectedPositionStrategy(origin, injector.get(ViewportRuler), injector.get(DOCUMENT), injector.get(Platform), injector.get(OverlayContainer));
}
var FlexibleConnectedPositionStrategy = class {
  _viewportRuler;
  _document;
  _platform;
  _overlayContainer;
  _overlayRef;
  _isInitialRender = false;
  _lastBoundingBoxSize = { width: 0, height: 0 };
  _isPushed = false;
  _canPush = true;
  _growAfterOpen = false;
  _hasFlexibleDimensions = true;
  _positionLocked = false;
  _originRect;
  _overlayRect;
  _viewportRect;
  _containerRect;
  _viewportMargin = 0;
  _scrollables = [];
  _preferredPositions = [];
  _origin;
  _pane;
  _isDisposed = false;
  _boundingBox = null;
  _lastPosition = null;
  _lastScrollVisibility = null;
  _positionChanges = new Subject();
  _resizeSubscription = Subscription.EMPTY;
  _offsetX = 0;
  _offsetY = 0;
  _transformOriginSelector;
  _appliedPanelClasses = [];
  _previousPushAmount = null;
  _popoverLocation = "global";
  positionChanges = this._positionChanges;
  get positions() {
    return this._preferredPositions;
  }
  constructor(connectedTo, _viewportRuler, _document2, _platform, _overlayContainer) {
    this._viewportRuler = _viewportRuler, this._document = _document2, this._platform = _platform, this._overlayContainer = _overlayContainer, this.setOrigin(connectedTo);
  }
  attach(overlayRef) {
    this._overlayRef && this._overlayRef, this._validatePositions(), overlayRef.hostElement.classList.add(boundingBoxClass), this._overlayRef = overlayRef, this._boundingBox = overlayRef.hostElement, this._pane = overlayRef.overlayElement, this._isDisposed = false, this._isInitialRender = true, this._lastPosition = null, this._resizeSubscription.unsubscribe(), this._resizeSubscription = this._viewportRuler.change().subscribe(() => {
      this._isInitialRender = true, this.apply();
    });
  }
  apply() {
    if (this._isDisposed || !this._platform.isBrowser) return;
    if (!this._isInitialRender && this._positionLocked && this._lastPosition) {
      this.reapplyLastPosition();
      return;
    }
    this._clearPanelClasses(), this._resetOverlayElementStyles(), this._resetBoundingBoxStyles(), this._viewportRect = this._getNarrowedViewportRect(), this._originRect = this._getOriginRect(), this._overlayRect = this._pane.getBoundingClientRect(), this._containerRect = this._getContainerRect();
    let originRect = this._originRect, overlayRect = this._overlayRect, viewportRect = this._viewportRect, containerRect = this._containerRect, flexibleFits = [], fallback;
    for (let pos of this._preferredPositions) {
      let originPoint = this._getOriginPoint(originRect, containerRect, pos), overlayPoint = this._getOverlayPoint(originPoint, overlayRect, pos), overlayFit = this._getOverlayFit(overlayPoint, overlayRect, viewportRect, pos);
      if (overlayFit.isCompletelyWithinViewport) {
        this._isPushed = false, this._applyPosition(pos, originPoint);
        return;
      }
      if (this._canFitWithFlexibleDimensions(overlayFit, overlayPoint, viewportRect)) {
        flexibleFits.push({ position: pos, origin: originPoint, overlayRect, boundingBoxRect: this._calculateBoundingBoxRect(originPoint, pos) });
        continue;
      }
      (!fallback || fallback.overlayFit.visibleArea < overlayFit.visibleArea) && (fallback = { overlayFit, overlayPoint, originPoint, position: pos, overlayRect });
    }
    if (flexibleFits.length) {
      let bestFit = null, bestScore = -1;
      for (let fit of flexibleFits) {
        let score = fit.boundingBoxRect.width * fit.boundingBoxRect.height * (fit.position.weight || 1);
        score > bestScore && (bestScore = score, bestFit = fit);
      }
      this._isPushed = false, this._applyPosition(bestFit.position, bestFit.origin);
      return;
    }
    if (this._canPush) {
      this._isPushed = true, this._applyPosition(fallback.position, fallback.originPoint);
      return;
    }
    this._applyPosition(fallback.position, fallback.originPoint);
  }
  detach() {
    this._clearPanelClasses(), this._lastPosition = null, this._previousPushAmount = null, this._resizeSubscription.unsubscribe();
  }
  dispose() {
    this._isDisposed || (this._boundingBox && extendStyles(this._boundingBox.style, { top: "", left: "", right: "", bottom: "", height: "", width: "", alignItems: "", justifyContent: "" }), this._pane && this._resetOverlayElementStyles(), this._overlayRef && this._overlayRef.hostElement.classList.remove(boundingBoxClass), this.detach(), this._positionChanges.complete(), this._overlayRef = this._boundingBox = null, this._isDisposed = true);
  }
  reapplyLastPosition() {
    if (this._isDisposed || !this._platform.isBrowser) return;
    let lastPosition = this._lastPosition;
    lastPosition ? (this._originRect = this._getOriginRect(), this._overlayRect = this._pane.getBoundingClientRect(), this._viewportRect = this._getNarrowedViewportRect(), this._containerRect = this._getContainerRect(), this._applyPosition(lastPosition, this._getOriginPoint(this._originRect, this._containerRect, lastPosition))) : this.apply();
  }
  withScrollableContainers(scrollables) {
    return this._scrollables = scrollables, this;
  }
  withPositions(positions) {
    return this._preferredPositions = positions, positions.indexOf(this._lastPosition) === -1 && (this._lastPosition = null), this._validatePositions(), this;
  }
  withViewportMargin(margin) {
    return this._viewportMargin = margin, this;
  }
  withFlexibleDimensions(flexibleDimensions = true) {
    return this._hasFlexibleDimensions = flexibleDimensions, this;
  }
  withGrowAfterOpen(growAfterOpen = true) {
    return this._growAfterOpen = growAfterOpen, this;
  }
  withPush(canPush = true) {
    return this._canPush = canPush, this;
  }
  withLockedPosition(isLocked = true) {
    return this._positionLocked = isLocked, this;
  }
  setOrigin(origin) {
    return this._origin = origin, this;
  }
  withDefaultOffsetX(offset) {
    return this._offsetX = offset, this;
  }
  withDefaultOffsetY(offset) {
    return this._offsetY = offset, this;
  }
  withTransformOriginOn(selector) {
    return this._transformOriginSelector = selector, this;
  }
  withPopoverLocation(location2) {
    return this._popoverLocation = location2, this;
  }
  getPopoverInsertionPoint() {
    return this._popoverLocation === "global" ? null : this._popoverLocation !== "inline" ? this._popoverLocation : this._origin instanceof ElementRef ? this._origin.nativeElement : isElement(this._origin) ? this._origin : null;
  }
  _getOriginPoint(originRect, containerRect, pos) {
    let x;
    if (pos.originX == "center") x = originRect.left + originRect.width / 2;
    else {
      let startX = this._isRtl() ? originRect.right : originRect.left, endX = this._isRtl() ? originRect.left : originRect.right;
      x = pos.originX == "start" ? startX : endX;
    }
    containerRect.left < 0 && (x -= containerRect.left);
    let y;
    return pos.originY == "center" ? y = originRect.top + originRect.height / 2 : y = pos.originY == "top" ? originRect.top : originRect.bottom, containerRect.top < 0 && (y -= containerRect.top), { x, y };
  }
  _getOverlayPoint(originPoint, overlayRect, pos) {
    let overlayStartX;
    pos.overlayX == "center" ? overlayStartX = -overlayRect.width / 2 : pos.overlayX === "start" ? overlayStartX = this._isRtl() ? -overlayRect.width : 0 : overlayStartX = this._isRtl() ? 0 : -overlayRect.width;
    let overlayStartY;
    return pos.overlayY == "center" ? overlayStartY = -overlayRect.height / 2 : overlayStartY = pos.overlayY == "top" ? 0 : -overlayRect.height, { x: originPoint.x + overlayStartX, y: originPoint.y + overlayStartY };
  }
  _getOverlayFit(point, rawOverlayRect, viewport, position) {
    let overlay = getRoundedBoundingClientRect(rawOverlayRect), { x, y } = point, offsetX = this._getOffset(position, "x"), offsetY = this._getOffset(position, "y");
    offsetX && (x += offsetX), offsetY && (y += offsetY);
    let leftOverflow = 0 - x, rightOverflow = x + overlay.width - viewport.width, topOverflow = 0 - y, bottomOverflow = y + overlay.height - viewport.height, visibleWidth = this._subtractOverflows(overlay.width, leftOverflow, rightOverflow), visibleHeight = this._subtractOverflows(overlay.height, topOverflow, bottomOverflow), visibleArea = visibleWidth * visibleHeight;
    return { visibleArea, isCompletelyWithinViewport: overlay.width * overlay.height === visibleArea, fitsInViewportVertically: visibleHeight === overlay.height, fitsInViewportHorizontally: visibleWidth == overlay.width };
  }
  _canFitWithFlexibleDimensions(fit, point, viewport) {
    if (this._hasFlexibleDimensions) {
      let availableHeight = viewport.bottom - point.y, availableWidth = viewport.right - point.x, minHeight = getPixelValue(this._overlayRef.getConfig().minHeight), minWidth = getPixelValue(this._overlayRef.getConfig().minWidth), verticalFit = fit.fitsInViewportVertically || minHeight != null && minHeight <= availableHeight, horizontalFit = fit.fitsInViewportHorizontally || minWidth != null && minWidth <= availableWidth;
      return verticalFit && horizontalFit;
    }
    return false;
  }
  _pushOverlayOnScreen(start, rawOverlayRect, scrollPosition) {
    if (this._previousPushAmount && this._positionLocked) return { x: start.x + this._previousPushAmount.x, y: start.y + this._previousPushAmount.y };
    let overlay = getRoundedBoundingClientRect(rawOverlayRect), viewport = this._viewportRect, overflowRight = Math.max(start.x + overlay.width - viewport.width, 0), overflowBottom = Math.max(start.y + overlay.height - viewport.height, 0), overflowTop = Math.max(viewport.top - scrollPosition.top - start.y, 0), overflowLeft = Math.max(viewport.left - scrollPosition.left - start.x, 0), pushX = 0, pushY = 0;
    return overlay.width <= viewport.width ? pushX = overflowLeft || -overflowRight : pushX = start.x < this._getViewportMarginStart() ? viewport.left - scrollPosition.left - start.x : 0, overlay.height <= viewport.height ? pushY = overflowTop || -overflowBottom : pushY = start.y < this._getViewportMarginTop() ? viewport.top - scrollPosition.top - start.y : 0, this._previousPushAmount = { x: pushX, y: pushY }, { x: start.x + pushX, y: start.y + pushY };
  }
  _applyPosition(position, originPoint) {
    if (this._setTransformOrigin(position), this._setOverlayElementStyles(originPoint, position), this._setBoundingBoxStyles(originPoint, position), position.panelClass && this._addPanelClasses(position.panelClass), this._positionChanges.observers.length) {
      let scrollVisibility = this._getScrollVisibility();
      if (position !== this._lastPosition || !this._lastScrollVisibility || !compareScrollVisibility(this._lastScrollVisibility, scrollVisibility)) {
        let changeEvent = new ConnectedOverlayPositionChange(position, scrollVisibility);
        this._positionChanges.next(changeEvent);
      }
      this._lastScrollVisibility = scrollVisibility;
    }
    this._lastPosition = position, this._isInitialRender = false;
  }
  _setTransformOrigin(position) {
    if (!this._transformOriginSelector) return;
    let elements = this._boundingBox.querySelectorAll(this._transformOriginSelector), xOrigin, yOrigin = position.overlayY;
    position.overlayX === "center" ? xOrigin = "center" : this._isRtl() ? xOrigin = position.overlayX === "start" ? "right" : "left" : xOrigin = position.overlayX === "start" ? "left" : "right";
    for (let i = 0; i < elements.length; i++) elements[i].style.transformOrigin = `${xOrigin} ${yOrigin}`;
  }
  _calculateBoundingBoxRect(origin, position) {
    let viewport = this._viewportRect, isRtl = this._isRtl(), height, top, bottom;
    if (position.overlayY === "top") top = origin.y, height = viewport.height - top + this._getViewportMarginBottom();
    else if (position.overlayY === "bottom") bottom = viewport.height - origin.y + this._getViewportMarginTop() + this._getViewportMarginBottom(), height = viewport.height - bottom + this._getViewportMarginTop();
    else {
      let smallestDistanceToViewportEdge = Math.min(viewport.bottom - origin.y + viewport.top, origin.y), previousHeight = this._lastBoundingBoxSize.height;
      height = smallestDistanceToViewportEdge * 2, top = origin.y - smallestDistanceToViewportEdge, height > previousHeight && !this._isInitialRender && !this._growAfterOpen && (top = origin.y - previousHeight / 2);
    }
    let isBoundedByRightViewportEdge = position.overlayX === "start" && !isRtl || position.overlayX === "end" && isRtl, isBoundedByLeftViewportEdge = position.overlayX === "end" && !isRtl || position.overlayX === "start" && isRtl, width, left, right;
    if (isBoundedByLeftViewportEdge) right = viewport.width - origin.x + this._getViewportMarginStart() + this._getViewportMarginEnd(), width = origin.x - this._getViewportMarginStart();
    else if (isBoundedByRightViewportEdge) left = origin.x, width = viewport.right - origin.x - this._getViewportMarginEnd();
    else {
      let smallestDistanceToViewportEdge = Math.min(viewport.right - origin.x + viewport.left, origin.x), previousWidth = this._lastBoundingBoxSize.width;
      width = smallestDistanceToViewportEdge * 2, left = origin.x - smallestDistanceToViewportEdge, width > previousWidth && !this._isInitialRender && !this._growAfterOpen && (left = origin.x - previousWidth / 2);
    }
    return { top, left, bottom, right, width, height };
  }
  _setBoundingBoxStyles(origin, position) {
    let boundingBoxRect = this._calculateBoundingBoxRect(origin, position);
    !this._isInitialRender && !this._growAfterOpen && (boundingBoxRect.height = Math.min(boundingBoxRect.height, this._lastBoundingBoxSize.height), boundingBoxRect.width = Math.min(boundingBoxRect.width, this._lastBoundingBoxSize.width));
    let styles = {};
    if (this._hasExactPosition()) styles.top = styles.left = "0", styles.bottom = styles.right = "auto", styles.maxHeight = styles.maxWidth = "", styles.width = styles.height = "100%";
    else {
      let maxHeight = this._overlayRef.getConfig().maxHeight, maxWidth = this._overlayRef.getConfig().maxWidth;
      styles.width = coerceCssPixelValue(boundingBoxRect.width), styles.height = coerceCssPixelValue(boundingBoxRect.height), styles.top = coerceCssPixelValue(boundingBoxRect.top) || "auto", styles.bottom = coerceCssPixelValue(boundingBoxRect.bottom) || "auto", styles.left = coerceCssPixelValue(boundingBoxRect.left) || "auto", styles.right = coerceCssPixelValue(boundingBoxRect.right) || "auto", position.overlayX === "center" ? styles.alignItems = "center" : styles.alignItems = position.overlayX === "end" ? "flex-end" : "flex-start", position.overlayY === "center" ? styles.justifyContent = "center" : styles.justifyContent = position.overlayY === "bottom" ? "flex-end" : "flex-start", maxHeight && (styles.maxHeight = coerceCssPixelValue(maxHeight)), maxWidth && (styles.maxWidth = coerceCssPixelValue(maxWidth));
    }
    this._lastBoundingBoxSize = boundingBoxRect, extendStyles(this._boundingBox.style, styles);
  }
  _resetBoundingBoxStyles() {
    extendStyles(this._boundingBox.style, { top: "0", left: "0", right: "0", bottom: "0", height: "", width: "", alignItems: "", justifyContent: "" });
  }
  _resetOverlayElementStyles() {
    extendStyles(this._pane.style, { top: "", left: "", bottom: "", right: "", position: "", transform: "" });
  }
  _setOverlayElementStyles(originPoint, position) {
    let styles = {}, hasExactPosition = this._hasExactPosition(), hasFlexibleDimensions = this._hasFlexibleDimensions, config2 = this._overlayRef.getConfig();
    if (hasExactPosition) {
      let scrollPosition = this._viewportRuler.getViewportScrollPosition();
      extendStyles(styles, this._getExactOverlayY(position, originPoint, scrollPosition)), extendStyles(styles, this._getExactOverlayX(position, originPoint, scrollPosition));
    } else styles.position = "static";
    let transformString = "", offsetX = this._getOffset(position, "x"), offsetY = this._getOffset(position, "y");
    offsetX && (transformString += `translateX(${offsetX}px) `), offsetY && (transformString += `translateY(${offsetY}px)`), styles.transform = transformString.trim(), config2.maxHeight && (hasExactPosition ? styles.maxHeight = coerceCssPixelValue(config2.maxHeight) : hasFlexibleDimensions && (styles.maxHeight = "")), config2.maxWidth && (hasExactPosition ? styles.maxWidth = coerceCssPixelValue(config2.maxWidth) : hasFlexibleDimensions && (styles.maxWidth = "")), extendStyles(this._pane.style, styles);
  }
  _getExactOverlayY(position, originPoint, scrollPosition) {
    let styles = { top: "", bottom: "" }, overlayPoint = this._getOverlayPoint(originPoint, this._overlayRect, position);
    if (this._isPushed && (overlayPoint = this._pushOverlayOnScreen(overlayPoint, this._overlayRect, scrollPosition)), position.overlayY === "bottom") {
      let documentHeight = this._document.documentElement.clientHeight;
      styles.bottom = `${documentHeight - (overlayPoint.y + this._overlayRect.height)}px`;
    } else styles.top = coerceCssPixelValue(overlayPoint.y);
    return styles;
  }
  _getExactOverlayX(position, originPoint, scrollPosition) {
    let styles = { left: "", right: "" }, overlayPoint = this._getOverlayPoint(originPoint, this._overlayRect, position);
    this._isPushed && (overlayPoint = this._pushOverlayOnScreen(overlayPoint, this._overlayRect, scrollPosition));
    let horizontalStyleProperty;
    if (this._isRtl() ? horizontalStyleProperty = position.overlayX === "end" ? "left" : "right" : horizontalStyleProperty = position.overlayX === "end" ? "right" : "left", horizontalStyleProperty === "right") {
      let documentWidth = this._document.documentElement.clientWidth;
      styles.right = `${documentWidth - (overlayPoint.x + this._overlayRect.width)}px`;
    } else styles.left = coerceCssPixelValue(overlayPoint.x);
    return styles;
  }
  _getScrollVisibility() {
    let originBounds = this._getOriginRect(), overlayBounds = this._pane.getBoundingClientRect(), scrollContainerBounds = this._scrollables.map((scrollable) => scrollable.getElementRef().nativeElement.getBoundingClientRect());
    return { isOriginClipped: isElementClippedByScrolling(originBounds, scrollContainerBounds), isOriginOutsideView: isElementScrolledOutsideView(originBounds, scrollContainerBounds), isOverlayClipped: isElementClippedByScrolling(overlayBounds, scrollContainerBounds), isOverlayOutsideView: isElementScrolledOutsideView(overlayBounds, scrollContainerBounds) };
  }
  _subtractOverflows(length, ...overflows) {
    return overflows.reduce((currentValue, currentOverflow) => currentValue - Math.max(currentOverflow, 0), length);
  }
  _getNarrowedViewportRect() {
    let width = this._document.documentElement.clientWidth, height = this._document.documentElement.clientHeight, scrollPosition = this._viewportRuler.getViewportScrollPosition();
    return { top: scrollPosition.top + this._getViewportMarginTop(), left: scrollPosition.left + this._getViewportMarginStart(), right: scrollPosition.left + width - this._getViewportMarginEnd(), bottom: scrollPosition.top + height - this._getViewportMarginBottom(), width: width - this._getViewportMarginStart() - this._getViewportMarginEnd(), height: height - this._getViewportMarginTop() - this._getViewportMarginBottom() };
  }
  _isRtl() {
    return this._overlayRef.getDirection() === "rtl";
  }
  _hasExactPosition() {
    return !this._hasFlexibleDimensions || this._isPushed;
  }
  _getOffset(position, axis) {
    return axis === "x" ? position.offsetX == null ? this._offsetX : position.offsetX : position.offsetY == null ? this._offsetY : position.offsetY;
  }
  _validatePositions() {
  }
  _addPanelClasses(cssClasses) {
    this._pane && coerceArray(cssClasses).forEach((cssClass) => {
      cssClass !== "" && this._appliedPanelClasses.indexOf(cssClass) === -1 && (this._appliedPanelClasses.push(cssClass), this._pane.classList.add(cssClass));
    });
  }
  _clearPanelClasses() {
    this._pane && (this._appliedPanelClasses.forEach((cssClass) => {
      this._pane.classList.remove(cssClass);
    }), this._appliedPanelClasses = []);
  }
  _getViewportMarginStart() {
    return typeof this._viewportMargin == "number" ? this._viewportMargin : this._viewportMargin?.start ?? 0;
  }
  _getViewportMarginEnd() {
    return typeof this._viewportMargin == "number" ? this._viewportMargin : this._viewportMargin?.end ?? 0;
  }
  _getViewportMarginTop() {
    return typeof this._viewportMargin == "number" ? this._viewportMargin : this._viewportMargin?.top ?? 0;
  }
  _getViewportMarginBottom() {
    return typeof this._viewportMargin == "number" ? this._viewportMargin : this._viewportMargin?.bottom ?? 0;
  }
  _getOriginRect() {
    let origin = this._origin;
    if (origin instanceof ElementRef) return origin.nativeElement.getBoundingClientRect();
    if (origin instanceof Element) return origin.getBoundingClientRect();
    let width = origin.width || 0, height = origin.height || 0;
    return { top: origin.y, bottom: origin.y + height, left: origin.x, right: origin.x + width, height, width };
  }
  _getContainerRect() {
    let isInlinePopover = this._overlayRef.getConfig().usePopover && this._popoverLocation !== "global", element = this._overlayContainer.getContainerElement();
    isInlinePopover && (element.style.display = "block");
    let dimensions = element.getBoundingClientRect();
    return isInlinePopover && (element.style.display = ""), dimensions;
  }
};
function extendStyles(destination, source) {
  for (let key in source) Object.hasOwn(source, key) && (destination[key] = source[key]);
  return destination;
}
function getPixelValue(input2) {
  if (typeof input2 != "number" && input2 != null) {
    let [value, units] = input2.split(cssUnitPattern);
    return !units || units === "px" ? parseFloat(value) : null;
  }
  return input2 || null;
}
function getRoundedBoundingClientRect(clientRect) {
  return { top: Math.floor(clientRect.top), right: Math.floor(clientRect.right), bottom: Math.floor(clientRect.bottom), left: Math.floor(clientRect.left), width: Math.floor(clientRect.width), height: Math.floor(clientRect.height) };
}
function compareScrollVisibility(a, b) {
  return a === b ? true : a.isOriginClipped === b.isOriginClipped && a.isOriginOutsideView === b.isOriginOutsideView && a.isOverlayClipped === b.isOverlayClipped && a.isOverlayOutsideView === b.isOverlayOutsideView;
}
var wrapperClass = "cdk-global-overlay-wrapper";
function createGlobalPositionStrategy(_injector) {
  return new GlobalPositionStrategy();
}
var GlobalPositionStrategy = class {
  _overlayRef;
  _cssPosition = "static";
  _topOffset = "";
  _bottomOffset = "";
  _alignItems = "";
  _xPosition = "";
  _xOffset = "";
  _width = "";
  _height = "";
  _isDisposed = false;
  attach(overlayRef) {
    let config2 = overlayRef.getConfig();
    this._overlayRef = overlayRef, this._width && !config2.width && overlayRef.updateSize({ width: this._width }), this._height && !config2.height && overlayRef.updateSize({ height: this._height }), overlayRef.hostElement.classList.add(wrapperClass), this._isDisposed = false;
  }
  top(value = "") {
    return this._bottomOffset = "", this._topOffset = value, this._alignItems = "flex-start", this;
  }
  left(value = "") {
    return this._xOffset = value, this._xPosition = "left", this;
  }
  bottom(value = "") {
    return this._topOffset = "", this._bottomOffset = value, this._alignItems = "flex-end", this;
  }
  right(value = "") {
    return this._xOffset = value, this._xPosition = "right", this;
  }
  start(value = "") {
    return this._xOffset = value, this._xPosition = "start", this;
  }
  end(value = "") {
    return this._xOffset = value, this._xPosition = "end", this;
  }
  width(value = "") {
    return this._overlayRef ? this._overlayRef.updateSize({ width: value }) : this._width = value, this;
  }
  height(value = "") {
    return this._overlayRef ? this._overlayRef.updateSize({ height: value }) : this._height = value, this;
  }
  centerHorizontally(offset = "") {
    return this.left(offset), this._xPosition = "center", this;
  }
  centerVertically(offset = "") {
    return this.top(offset), this._alignItems = "center", this;
  }
  apply() {
    if (!this._overlayRef || !this._overlayRef.hasAttached()) return;
    let styles = this._overlayRef.overlayElement.style, parentStyles = this._overlayRef.hostElement.style, config2 = this._overlayRef.getConfig(), { width, height, maxWidth, maxHeight } = config2, shouldBeFlushHorizontally = (width === "100%" || width === "100vw") && (!maxWidth || maxWidth === "100%" || maxWidth === "100vw"), shouldBeFlushVertically = (height === "100%" || height === "100vh") && (!maxHeight || maxHeight === "100%" || maxHeight === "100vh"), xPosition = this._xPosition, xOffset = this._xOffset, isRtl = this._overlayRef.getConfig().direction === "rtl", marginLeft = "", marginRight = "", justifyContent = "";
    shouldBeFlushHorizontally ? justifyContent = "flex-start" : xPosition === "center" ? (justifyContent = "center", isRtl ? marginRight = xOffset : marginLeft = xOffset) : isRtl ? xPosition === "left" || xPosition === "end" ? (justifyContent = "flex-end", marginLeft = xOffset) : (xPosition === "right" || xPosition === "start") && (justifyContent = "flex-start", marginRight = xOffset) : xPosition === "left" || xPosition === "start" ? (justifyContent = "flex-start", marginLeft = xOffset) : (xPosition === "right" || xPosition === "end") && (justifyContent = "flex-end", marginRight = xOffset), styles.position = this._cssPosition, styles.marginLeft = shouldBeFlushHorizontally ? "0" : marginLeft, styles.marginTop = shouldBeFlushVertically ? "0" : this._topOffset, styles.marginBottom = this._bottomOffset, styles.marginRight = shouldBeFlushHorizontally ? "0" : marginRight, parentStyles.justifyContent = justifyContent, parentStyles.alignItems = shouldBeFlushVertically ? "flex-start" : this._alignItems;
  }
  dispose() {
    if (this._isDisposed || !this._overlayRef) return;
    let styles = this._overlayRef.overlayElement.style, parent = this._overlayRef.hostElement, parentStyles = parent.style;
    parent.classList.remove(wrapperClass), parentStyles.justifyContent = parentStyles.alignItems = styles.marginTop = styles.marginBottom = styles.marginLeft = styles.marginRight = styles.position = "", this._overlayRef = null, this._isDisposed = true;
  }
}, OverlayPositionBuilder = (() => {
  class OverlayPositionBuilder2 {
    _injector = inject2(Injector);
    global() {
      return createGlobalPositionStrategy();
    }
    flexibleConnectedTo(origin) {
      return createFlexibleConnectedPositionStrategy(this._injector, origin);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || OverlayPositionBuilder2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: OverlayPositionBuilder2, factory: OverlayPositionBuilder2.\u0275fac });
  }
  return OverlayPositionBuilder2;
})(), OVERLAY_DEFAULT_CONFIG = new InjectionToken("OVERLAY_DEFAULT_CONFIG");
function createOverlayRef(injector, config2) {
  injector.get(_CdkPrivateStyleLoader).load(_CdkOverlayStyleLoader);
  let overlayContainer = injector.get(OverlayContainer), doc = injector.get(DOCUMENT), idGenerator = injector.get(_IdGenerator), appRef = injector.get(ApplicationRef), directionality = injector.get(Directionality), renderer = injector.get(Renderer2, null, { optional: true }) || injector.get(RendererFactory2).createRenderer(null, null), overlayConfig = new OverlayConfig(config2), defaultUsePopover = injector.get(OVERLAY_DEFAULT_CONFIG, null, { optional: true })?.usePopover ?? true;
  overlayConfig.direction = overlayConfig.direction || directionality.value, !doc.body || !("showPopover" in doc.body) ? overlayConfig.usePopover = false : overlayConfig.usePopover = config2?.usePopover ?? defaultUsePopover;
  let pane = doc.createElement("div"), host = doc.createElement("div");
  pane.id = idGenerator.getId("cdk-overlay-"), pane.classList.add("cdk-overlay-pane"), host.appendChild(pane), overlayConfig.usePopover && (host.setAttribute("popover", "manual"), host.classList.add("cdk-overlay-popover"));
  let customInsertionPoint = overlayConfig.usePopover ? overlayConfig.positionStrategy?.getPopoverInsertionPoint?.() : null;
  return isElement(customInsertionPoint) ? customInsertionPoint.after(host) : customInsertionPoint?.type === "parent" ? customInsertionPoint.element.appendChild(host) : overlayContainer.getContainerElement().appendChild(host), new OverlayRef(new DomPortalOutlet(pane, appRef, injector), host, pane, overlayConfig, injector.get(NgZone), injector.get(OverlayKeyboardDispatcher), doc, injector.get(Location), injector.get(OverlayOutsideClickDispatcher), config2?.disableAnimations ?? injector.get(ANIMATION_MODULE_TYPE, null, { optional: true }) === "NoopAnimations", injector.get(EnvironmentInjector), renderer);
}
var Overlay = (() => {
  class Overlay2 {
    scrollStrategies = inject2(ScrollStrategyOptions);
    _positionBuilder = inject2(OverlayPositionBuilder);
    _injector = inject2(Injector);
    create(config2) {
      return createOverlayRef(this._injector, config2);
    }
    position() {
      return this._positionBuilder;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Overlay2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: Overlay2, factory: Overlay2.\u0275fac });
  }
  return Overlay2;
})();
function isFakeMousedownFromScreenReader(event) {
  return event.buttons === 0 || event.detail === 0;
}
function isFakeTouchstartFromScreenReader(event) {
  let touch = event.touches && event.touches[0] || event.changedTouches && event.changedTouches[0];
  return !!touch && touch.identifier === -1 && (touch.radiusX == null || touch.radiusX === 1) && (touch.radiusY == null || touch.radiusY === 1);
}
var supportsPassiveEvents;
function supportsPassiveEventListeners() {
  if (supportsPassiveEvents == null && typeof window < "u") try {
    window.addEventListener("test", null, Object.defineProperty({}, "passive", { get: () => supportsPassiveEvents = true }));
  } finally {
    supportsPassiveEvents = supportsPassiveEvents || false;
  }
  return supportsPassiveEvents;
}
function normalizePassiveListenerOptions(options) {
  return supportsPassiveEventListeners() ? options : !!options.capture;
}
var INPUT_MODALITY_DETECTOR_OPTIONS = new InjectionToken("cdk-input-modality-detector-options"), INPUT_MODALITY_DETECTOR_DEFAULT_OPTIONS = { ignoreKeys: [18, 17, 224, 91, 16] }, TOUCH_BUFFER_MS = 650, modalityEventListenerOptions = { passive: true, capture: true }, InputModalityDetector = (() => {
  class InputModalityDetector2 {
    _platform = inject2(Platform);
    _listenerCleanups;
    modalityDetected;
    modalityChanged;
    get mostRecentModality() {
      return this._modality.value;
    }
    _mostRecentTarget = null;
    _modality = new BehaviorSubject(null);
    _options;
    _lastTouchMs = 0;
    _onKeydown = (event) => {
      this._options?.ignoreKeys?.some((keyCode) => keyCode === event.keyCode) || (this._modality.next("keyboard"), this._mostRecentTarget = _getEventTarget(event));
    };
    _onMousedown = (event) => {
      Date.now() - this._lastTouchMs < TOUCH_BUFFER_MS || (this._modality.next(isFakeMousedownFromScreenReader(event) ? "keyboard" : "mouse"), this._mostRecentTarget = _getEventTarget(event));
    };
    _onTouchstart = (event) => {
      if (isFakeTouchstartFromScreenReader(event)) {
        this._modality.next("keyboard");
        return;
      }
      this._lastTouchMs = Date.now(), this._modality.next("touch"), this._mostRecentTarget = _getEventTarget(event);
    };
    constructor() {
      let ngZone = inject2(NgZone), document2 = inject2(DOCUMENT), options = inject2(INPUT_MODALITY_DETECTOR_OPTIONS, { optional: true });
      if (this._options = __spreadValues(__spreadValues({}, INPUT_MODALITY_DETECTOR_DEFAULT_OPTIONS), options), this.modalityDetected = this._modality.pipe(skip(1)), this.modalityChanged = this.modalityDetected.pipe(distinctUntilChanged()), this._platform.isBrowser) {
        let renderer = inject2(RendererFactory2).createRenderer(null, null);
        this._listenerCleanups = ngZone.runOutsideAngular(() => [renderer.listen(document2, "keydown", this._onKeydown, modalityEventListenerOptions), renderer.listen(document2, "mousedown", this._onMousedown, modalityEventListenerOptions), renderer.listen(document2, "touchstart", this._onTouchstart, modalityEventListenerOptions)]);
      }
    }
    ngOnDestroy() {
      this._modality.complete(), this._listenerCleanups?.forEach((cleanup) => cleanup());
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || InputModalityDetector2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: InputModalityDetector2, factory: InputModalityDetector2.\u0275fac });
  }
  return InputModalityDetector2;
})(), FocusMonitorDetectionMode = (function(FocusMonitorDetectionMode2) {
  return FocusMonitorDetectionMode2[FocusMonitorDetectionMode2.IMMEDIATE = 0] = "IMMEDIATE", FocusMonitorDetectionMode2[FocusMonitorDetectionMode2.EVENTUAL = 1] = "EVENTUAL", FocusMonitorDetectionMode2;
})(FocusMonitorDetectionMode || {}), FOCUS_MONITOR_DEFAULT_OPTIONS = new InjectionToken("cdk-focus-monitor-default-options"), captureEventListenerOptions = normalizePassiveListenerOptions({ passive: true, capture: true }), FocusMonitor = (() => {
  class FocusMonitor2 {
    _ngZone = inject2(NgZone);
    _platform = inject2(Platform);
    _inputModalityDetector = inject2(InputModalityDetector);
    _origin = null;
    _lastFocusOrigin = null;
    _windowFocused = false;
    _windowFocusTimeoutId;
    _originTimeoutId;
    _originFromTouchInteraction = false;
    _elementInfo = /* @__PURE__ */ new Map();
    _monitoredElementCount = 0;
    _rootNodeFocusListenerCount = /* @__PURE__ */ new Map();
    _detectionMode;
    _windowFocusListener = () => {
      this._windowFocused = true, this._windowFocusTimeoutId = setTimeout(() => this._windowFocused = false);
    };
    _document = inject2(DOCUMENT);
    _stopInputModalityDetector = new Subject();
    constructor() {
      let options = inject2(FOCUS_MONITOR_DEFAULT_OPTIONS, { optional: true });
      this._detectionMode = options?.detectionMode || FocusMonitorDetectionMode.IMMEDIATE;
    }
    _rootNodeFocusAndBlurListener = (event) => {
      let target = _getEventTarget(event);
      for (let element = target; element; element = element.parentElement) event.type === "focus" ? this._onFocus(event, element) : this._onBlur(event, element);
    };
    monitor(element, checkChildren = false) {
      let nativeElement = coerceElement(element);
      if (!this._platform.isBrowser || nativeElement.nodeType !== 1) return of();
      let rootNode = _getShadowRoot(nativeElement) || this._document, cachedInfo = this._elementInfo.get(nativeElement);
      if (cachedInfo) return checkChildren && (cachedInfo.checkChildren = true), cachedInfo.subject;
      let info = { checkChildren, subject: new Subject(), rootNode };
      return this._elementInfo.set(nativeElement, info), this._registerGlobalListeners(info), info.subject;
    }
    stopMonitoring(element) {
      let nativeElement = coerceElement(element), elementInfo = this._elementInfo.get(nativeElement);
      elementInfo && (elementInfo.subject.complete(), this._setClasses(nativeElement), this._elementInfo.delete(nativeElement), this._removeGlobalListeners(elementInfo));
    }
    focusVia(element, origin, options) {
      let nativeElement = coerceElement(element), focusedElement = this._document.activeElement;
      nativeElement === focusedElement ? this._getClosestElementsInfo(nativeElement).forEach(([currentElement, info]) => this._originChanged(currentElement, origin, info)) : (this._setOrigin(origin), typeof nativeElement.focus == "function" && nativeElement.focus(options));
    }
    ngOnDestroy() {
      this._elementInfo.forEach((_info, element) => this.stopMonitoring(element));
    }
    _getWindow() {
      return this._document.defaultView || window;
    }
    _getFocusOrigin(focusEventTarget) {
      return this._origin ? this._originFromTouchInteraction ? this._shouldBeAttributedToTouch(focusEventTarget) ? "touch" : "program" : this._origin : this._windowFocused && this._lastFocusOrigin ? this._lastFocusOrigin : focusEventTarget && this._isLastInteractionFromInputLabel(focusEventTarget) ? "mouse" : "program";
    }
    _shouldBeAttributedToTouch(focusEventTarget) {
      return this._detectionMode === FocusMonitorDetectionMode.EVENTUAL || !!focusEventTarget?.contains(this._inputModalityDetector._mostRecentTarget);
    }
    _setClasses(element, origin) {
      element.classList.toggle("cdk-focused", !!origin), element.classList.toggle("cdk-touch-focused", origin === "touch"), element.classList.toggle("cdk-keyboard-focused", origin === "keyboard"), element.classList.toggle("cdk-mouse-focused", origin === "mouse"), element.classList.toggle("cdk-program-focused", origin === "program");
    }
    _setOrigin(origin, isFromInteraction = false) {
      this._ngZone.runOutsideAngular(() => {
        if (this._origin = origin, this._originFromTouchInteraction = origin === "touch" && isFromInteraction, this._detectionMode === FocusMonitorDetectionMode.IMMEDIATE) {
          clearTimeout(this._originTimeoutId);
          let ms = this._originFromTouchInteraction ? TOUCH_BUFFER_MS : 1;
          this._originTimeoutId = setTimeout(() => this._origin = null, ms);
        }
      });
    }
    _onFocus(event, element) {
      let elementInfo = this._elementInfo.get(element), focusEventTarget = _getEventTarget(event);
      !elementInfo || !elementInfo.checkChildren && element !== focusEventTarget || this._originChanged(element, this._getFocusOrigin(focusEventTarget), elementInfo);
    }
    _onBlur(event, element) {
      let elementInfo = this._elementInfo.get(element);
      !elementInfo || elementInfo.checkChildren && event.relatedTarget instanceof Node && element.contains(event.relatedTarget) || (this._setClasses(element), this._emitOrigin(elementInfo, null));
    }
    _emitOrigin(info, origin) {
      info.subject.observers.length && this._ngZone.run(() => info.subject.next(origin));
    }
    _registerGlobalListeners(elementInfo) {
      if (!this._platform.isBrowser) return;
      let rootNode = elementInfo.rootNode, rootNodeFocusListeners = this._rootNodeFocusListenerCount.get(rootNode) || 0;
      rootNodeFocusListeners || this._ngZone.runOutsideAngular(() => {
        rootNode.addEventListener("focus", this._rootNodeFocusAndBlurListener, captureEventListenerOptions), rootNode.addEventListener("blur", this._rootNodeFocusAndBlurListener, captureEventListenerOptions);
      }), this._rootNodeFocusListenerCount.set(rootNode, rootNodeFocusListeners + 1), ++this._monitoredElementCount === 1 && (this._ngZone.runOutsideAngular(() => {
        this._getWindow().addEventListener("focus", this._windowFocusListener);
      }), this._inputModalityDetector.modalityDetected.pipe(takeUntil(this._stopInputModalityDetector)).subscribe((modality) => {
        this._setOrigin(modality, true);
      }));
    }
    _removeGlobalListeners(elementInfo) {
      let rootNode = elementInfo.rootNode;
      if (this._rootNodeFocusListenerCount.has(rootNode)) {
        let rootNodeFocusListeners = this._rootNodeFocusListenerCount.get(rootNode);
        rootNodeFocusListeners > 1 ? this._rootNodeFocusListenerCount.set(rootNode, rootNodeFocusListeners - 1) : (rootNode.removeEventListener("focus", this._rootNodeFocusAndBlurListener, captureEventListenerOptions), rootNode.removeEventListener("blur", this._rootNodeFocusAndBlurListener, captureEventListenerOptions), this._rootNodeFocusListenerCount.delete(rootNode));
      }
      --this._monitoredElementCount || (this._getWindow().removeEventListener("focus", this._windowFocusListener), this._stopInputModalityDetector.next(), clearTimeout(this._windowFocusTimeoutId), clearTimeout(this._originTimeoutId));
    }
    _originChanged(element, origin, elementInfo) {
      this._setClasses(element, origin), this._emitOrigin(elementInfo, origin), this._lastFocusOrigin = origin;
    }
    _getClosestElementsInfo(element) {
      let results = [];
      return this._elementInfo.forEach((info, currentElement) => {
        (currentElement === element || info.checkChildren && currentElement.contains(element)) && results.push([currentElement, info]);
      }), results;
    }
    _isLastInteractionFromInputLabel(focusEventTarget) {
      let { _mostRecentTarget: mostRecentTarget, mostRecentModality } = this._inputModalityDetector;
      if (mostRecentModality !== "mouse" || !mostRecentTarget || mostRecentTarget === focusEventTarget || focusEventTarget.nodeName !== "INPUT" && focusEventTarget.nodeName !== "TEXTAREA" || focusEventTarget.disabled) return false;
      let labels = focusEventTarget.labels;
      if (labels) {
        for (let i = 0; i < labels.length; i++) if (labels[i].contains(mostRecentTarget)) return true;
      }
      return false;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || FocusMonitor2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: FocusMonitor2, factory: FocusMonitor2.\u0275fac });
  }
  return FocusMonitor2;
})();
var _VisuallyHiddenLoader = (() => {
  class _VisuallyHiddenLoader2 {
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || _VisuallyHiddenLoader2)();
    };
    static \u0275cmp = \u0275\u0275defineComponent({ type: _VisuallyHiddenLoader2, selectors: [["ng-component"]], exportAs: ["cdkVisuallyHidden"], decls: 0, vars: 0, template: function(rf, ctx) {
    }, styles: [`.cdk-visually-hidden {
  border: 0;
  clip: rect(0 0 0 0);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  width: 1px;
  white-space: nowrap;
  outline: 0;
  -webkit-appearance: none;
  -moz-appearance: none;
  left: 0;
}
[dir=rtl] .cdk-visually-hidden {
  left: auto;
  right: 0;
}
`], encapsulation: 2 });
  }
  return _VisuallyHiddenLoader2;
})();
var InteractivityChecker = (() => {
  class InteractivityChecker2 {
    _platform = inject2(Platform);
    isDisabled(element) {
      return element.hasAttribute("disabled");
    }
    isVisible(element) {
      return hasGeometry(element) && getComputedStyle(element).visibility === "visible";
    }
    isTabbable(element) {
      if (!this._platform.isBrowser) return false;
      let frameElement = getFrameElement(getWindow(element));
      if (frameElement && (getTabIndexValue(frameElement) === -1 || !this.isVisible(frameElement))) return false;
      let nodeName = element.nodeName.toLowerCase(), tabIndexValue = getTabIndexValue(element);
      return element.hasAttribute("contenteditable") ? tabIndexValue !== -1 : nodeName === "iframe" || nodeName === "object" || this._platform.WEBKIT && this._platform.IOS && !isPotentiallyTabbableIOS(element) ? false : nodeName === "audio" ? element.hasAttribute("controls") ? tabIndexValue !== -1 : false : nodeName === "video" ? tabIndexValue === -1 ? false : tabIndexValue !== null ? true : this._platform.FIREFOX || element.hasAttribute("controls") : element.tabIndex >= 0;
    }
    isFocusable(element, config2) {
      return isPotentiallyFocusable(element) && !this.isDisabled(element) && (config2?.ignoreVisibility || this.isVisible(element));
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || InteractivityChecker2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: InteractivityChecker2, factory: InteractivityChecker2.\u0275fac });
  }
  return InteractivityChecker2;
})();
function getFrameElement(window3) {
  try {
    return window3.frameElement;
  } catch {
    return null;
  }
}
function hasGeometry(element) {
  return !!(element.offsetWidth || element.offsetHeight || typeof element.getClientRects == "function" && element.getClientRects().length);
}
function isNativeFormElement(element) {
  let nodeName = element.nodeName.toLowerCase();
  return nodeName === "input" || nodeName === "select" || nodeName === "button" || nodeName === "textarea";
}
function isHiddenInput(element) {
  return isInputElement(element) && element.type == "hidden";
}
function isAnchorWithHref(element) {
  return isAnchorElement(element) && element.hasAttribute("href");
}
function isInputElement(element) {
  return element.nodeName.toLowerCase() == "input";
}
function isAnchorElement(element) {
  return element.nodeName.toLowerCase() == "a";
}
function hasValidTabIndex(element) {
  if (!element.hasAttribute("tabindex") || element.tabIndex === void 0) return false;
  let tabIndex = element.getAttribute("tabindex");
  return !!(tabIndex && !isNaN(parseInt(tabIndex, 10)));
}
function getTabIndexValue(element) {
  if (!hasValidTabIndex(element)) return null;
  let tabIndex = parseInt(element.getAttribute("tabindex") || "", 10);
  return isNaN(tabIndex) ? -1 : tabIndex;
}
function isPotentiallyTabbableIOS(element) {
  let nodeName = element.nodeName.toLowerCase(), inputType = nodeName === "input" && element.type;
  return inputType === "text" || inputType === "password" || nodeName === "select" || nodeName === "textarea";
}
function isPotentiallyFocusable(element) {
  return isHiddenInput(element) ? false : isNativeFormElement(element) || isAnchorWithHref(element) || element.hasAttribute("contenteditable") || hasValidTabIndex(element);
}
function getWindow(node) {
  return node.ownerDocument && node.ownerDocument.defaultView || window;
}
var FocusTrap = class {
  _element;
  _checker;
  _ngZone;
  _document;
  _injector;
  _startAnchor = null;
  _endAnchor = null;
  _hasAttached = false;
  startAnchorListener = () => {
    !this.focusLastTabbableElement() && this._checker.isFocusable(this._element) && this._element.focus();
  };
  endAnchorListener = () => {
    !this.focusFirstTabbableElement() && this._checker.isFocusable(this._element) && this._element.focus();
  };
  get enabled() {
    return this._enabled;
  }
  set enabled(value) {
    this._enabled = value, this._startAnchor && this._endAnchor && (this._toggleAnchorTabIndex(value, this._startAnchor), this._toggleAnchorTabIndex(value, this._endAnchor));
  }
  _enabled = true;
  constructor(_element, _checker, _ngZone, _document2, deferAnchors = false, _injector) {
    this._element = _element, this._checker = _checker, this._ngZone = _ngZone, this._document = _document2, this._injector = _injector, deferAnchors || this.attachAnchors();
  }
  destroy() {
    let startAnchor = this._startAnchor, endAnchor = this._endAnchor;
    startAnchor && (startAnchor.removeEventListener("focus", this.startAnchorListener), startAnchor.remove()), endAnchor && (endAnchor.removeEventListener("focus", this.endAnchorListener), endAnchor.remove()), this._startAnchor = this._endAnchor = null, this._hasAttached = false;
  }
  attachAnchors() {
    return this._hasAttached ? true : (this._ngZone.runOutsideAngular(() => {
      this._startAnchor || (this._startAnchor = this._createAnchor(), this._startAnchor.addEventListener("focus", this.startAnchorListener)), this._endAnchor || (this._endAnchor = this._createAnchor(), this._endAnchor.addEventListener("focus", this.endAnchorListener));
    }), this._element.parentNode && (this._element.parentNode.insertBefore(this._startAnchor, this._element), this._element.parentNode.insertBefore(this._endAnchor, this._element.nextSibling), this._hasAttached = true), this._hasAttached);
  }
  focusInitialElementWhenReady(options) {
    return new Promise((resolve) => {
      this._executeOnStable(() => resolve(this.focusInitialElement(options)));
    });
  }
  focusFirstTabbableElementWhenReady(options) {
    return new Promise((resolve) => {
      this._executeOnStable(() => resolve(this.focusFirstTabbableElement(options)));
    });
  }
  focusLastTabbableElementWhenReady(options) {
    return new Promise((resolve) => {
      this._executeOnStable(() => resolve(this.focusLastTabbableElement(options)));
    });
  }
  _getRegionBoundary(bound) {
    let markers = this._element.querySelectorAll(`[cdk-focus-region-${bound}], [cdkFocusRegion${bound}], [cdk-focus-${bound}]`);
    return bound == "start" ? markers.length ? markers[0] : this._getFirstTabbableElement(this._element) : markers.length ? markers[markers.length - 1] : this._getLastTabbableElement(this._element);
  }
  focusInitialElement(options) {
    let redirectToElement = this._element.querySelector("[cdk-focus-initial], [cdkFocusInitial]");
    if (redirectToElement) {
      if (!this._checker.isFocusable(redirectToElement)) {
        let focusableChild = this._getFirstTabbableElement(redirectToElement);
        return focusableChild?.focus(options), !!focusableChild;
      }
      return redirectToElement.focus(options), true;
    }
    return this.focusFirstTabbableElement(options);
  }
  focusFirstTabbableElement(options) {
    let redirectToElement = this._getRegionBoundary("start");
    return redirectToElement && redirectToElement.focus(options), !!redirectToElement;
  }
  focusLastTabbableElement(options) {
    let redirectToElement = this._getRegionBoundary("end");
    return redirectToElement && redirectToElement.focus(options), !!redirectToElement;
  }
  hasAttached() {
    return this._hasAttached;
  }
  _getFirstTabbableElement(root) {
    if (this._checker.isFocusable(root) && this._checker.isTabbable(root)) return root;
    let children = root.children;
    for (let i = 0; i < children.length; i++) {
      let tabbableChild = children[i].nodeType === this._document.ELEMENT_NODE ? this._getFirstTabbableElement(children[i]) : null;
      if (tabbableChild) return tabbableChild;
    }
    return null;
  }
  _getLastTabbableElement(root) {
    if (this._checker.isFocusable(root) && this._checker.isTabbable(root)) return root;
    let children = root.children;
    for (let i = children.length - 1; i >= 0; i--) {
      let tabbableChild = children[i].nodeType === this._document.ELEMENT_NODE ? this._getLastTabbableElement(children[i]) : null;
      if (tabbableChild) return tabbableChild;
    }
    return null;
  }
  _createAnchor() {
    let anchor = this._document.createElement("div");
    return this._toggleAnchorTabIndex(this._enabled, anchor), anchor.classList.add("cdk-visually-hidden"), anchor.classList.add("cdk-focus-trap-anchor"), anchor.setAttribute("aria-hidden", "true"), anchor;
  }
  _toggleAnchorTabIndex(isEnabled, anchor) {
    isEnabled ? anchor.setAttribute("tabindex", "0") : anchor.removeAttribute("tabindex");
  }
  toggleAnchors(enabled) {
    this._startAnchor && this._endAnchor && (this._toggleAnchorTabIndex(enabled, this._startAnchor), this._toggleAnchorTabIndex(enabled, this._endAnchor));
  }
  _executeOnStable(fn) {
    afterNextRender(fn, { injector: this._injector });
  }
}, FocusTrapFactory = (() => {
  class FocusTrapFactory2 {
    _checker = inject2(InteractivityChecker);
    _ngZone = inject2(NgZone);
    _document = inject2(DOCUMENT);
    _injector = inject2(Injector);
    constructor() {
      inject2(_CdkPrivateStyleLoader).load(_VisuallyHiddenLoader);
    }
    create(element, deferCaptureElements = false) {
      return new FocusTrap(element, this._checker, this._ngZone, this._document, deferCaptureElements, this._injector);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || FocusTrapFactory2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: FocusTrapFactory2, factory: FocusTrapFactory2.\u0275fac });
  }
  return FocusTrapFactory2;
})();
var createDefaultOptions = () => ({ attachPositions: [], attachTo: null, autoFocus: false, backdropClass: "", closeOnOutsidePointerEvents: false, disableClose: false, hasBackdrop: false, panelClass: "", positionStrategy: null, role: null, scrollStrategy: null }), cloneDefaultOptions = (options) => __spreadProps(__spreadValues({}, options), { attachPositions: [...options.attachPositions] }), defaultOptions = createDefaultOptions(), BRN_OVERLAY_DEFAULT_OPTIONS = new InjectionToken("brn-overlay-default-options", { providedIn: "root", factory: createDefaultOptions });
function provideBrnOverlayDefaultOptions(options) {
  return { provide: BRN_OVERLAY_DEFAULT_OPTIONS, useValue: cloneDefaultOptions(__spreadValues(__spreadValues({}, createDefaultOptions()), options)) };
}
function injectBrnOverlayDefaultOptions() {
  return cloneDefaultOptions(inject2(BRN_OVERLAY_DEFAULT_OPTIONS, { optional: true }) ?? defaultOptions);
}
var BRN_OVERLAY_DATA = new InjectionToken("brn-overlay-data");
var BrnOverlayRef = class {
  _overlayRef;
  _injector;
  overlayId;
  initialOptions;
  _onDisposed;
  _closing = new Subject();
  closing$ = this._closing.asObservable();
  _closed = new ReplaySubject(1);
  closed$ = this._closed.asObservable();
  _stateChanged = new ReplaySubject(1);
  stateChanged$ = this._stateChanged.asObservable();
  _phase = signal("open");
  phase = this._phase.asReadonly();
  state = computed(() => this._phase() === "open" ? "open" : "closed");
  _closeGeneration = 0;
  _panelClasses;
  _backdropClasses;
  get open() {
    return this._phase() === "open";
  }
  get id() {
    return this.initialOptions.id;
  }
  constructor(_overlayRef, _injector, overlayId, initialOptions, _onDisposed) {
    this._overlayRef = _overlayRef, this._injector = _injector, this.overlayId = overlayId, this.initialOptions = initialOptions, this._onDisposed = _onDisposed, this._panelClasses = cssClassesToArray(initialOptions.panelClass), this._backdropClasses = cssClassesToArray(initialOptions.backdropClass), this._setDataState("open"), this._stateChanged.next("open");
  }
  close(result) {
    if (!this.open) return;
    let generation = ++this._closeGeneration, animationsBeforeClose = new Set(this._getActiveAnimations());
    this._phase.set("closing"), this._setDataState("closed"), this._closing.next(), this._stateChanged.next("closed"), afterNextRender(() => {
      this._finishClose(generation, animationsBeforeClose, result);
    }, { injector: this._injector });
  }
  dismiss(reason, target) {
    let options = this.initialOptions;
    return !this.open || options.disableClose || reason === "outside" && (!options.closeOnOutsidePointerEvents || this._isWithinOrigin(target)) ? false : (this.close(), true);
  }
  _isWithinOrigin(target) {
    let origin = this.initialOptions.attachTo;
    if (!origin || !(target instanceof Node)) return false;
    let element = origin instanceof Element ? origin : "nativeElement" in origin ? origin.nativeElement : null;
    return element instanceof Element && element.contains(target);
  }
  reopen() {
    this._phase() === "closing" && (this._closeGeneration++, this._phase.set("open"), this._setDataState("open"), this._stateChanged.next("open"));
  }
  forceClose(result) {
    this._phase() !== "closed" && (this._closeGeneration++, this._dispose(result));
  }
  setPanelClass(panelClass) {
    this._panelClasses.length && this._overlayRef.removePanelClass(this._panelClasses), this._panelClasses = cssClassesToArray(panelClass), this._panelClasses.length && this._overlayRef.addPanelClass(this._panelClasses);
  }
  setBackdropClass(backdropClass) {
    let backdrop = this._overlayRef.backdropElement;
    backdrop && (backdrop.classList.remove(...this._backdropClasses), this._backdropClasses = cssClassesToArray(backdropClass), backdrop.classList.add(...this._backdropClasses));
  }
  updatePosition() {
    this._overlayRef.updatePosition();
  }
  async _finishClose(generation, animationsBeforeClose, result) {
    if (generation !== this._closeGeneration || this._phase() !== "closing") return;
    let exitAnimations = this._getActiveAnimations().filter((animation) => !animationsBeforeClose.has(animation));
    for (let animation of exitAnimations) animation.effect?.updateTiming({ fill: "forwards" });
    await waitForAnimations(exitAnimations), generation === this._closeGeneration && this._phase() === "closing" && this._dispose(result);
  }
  _dispose(result) {
    this._phase.set("closed"), this._overlayRef.dispose(), this._onDisposed(), this._closed.next(result), this._closed.complete(), this._closing.complete(), this._stateChanged.complete();
  }
  _getActiveAnimations() {
    return getActiveElementAnimations([this._overlayRef.overlayElement, this._overlayRef.backdropElement]);
  }
  _setDataState(state) {
    this._overlayRef.overlayElement.setAttribute("data-state", state), this._overlayRef.backdropElement?.setAttribute("data-state", state);
  }
}, overlaySequence = 0, BrnOverlayService = (() => {
  class BrnOverlayService2 {
    _overlay = inject2(Overlay);
    _positionBuilder = inject2(OverlayPositionBuilder);
    _scrollStrategies = inject2(ScrollStrategyOptions);
    _injector = inject2(Injector);
    _interactivityChecker = inject2(InteractivityChecker);
    _defaultOptions = injectBrnOverlayDefaultOptions();
    _openOverlayIds = /* @__PURE__ */ new Set();
    _overlayStack = [];
    open(content, vcr, context3, options) {
      let overlayId = ++overlaySequence, mergedOptions = __spreadProps(__spreadValues(__spreadValues({}, this._defaultOptions), options), { id: options?.id ?? `brn-overlay-${overlayId}` });
      if (this._openOverlayIds.has(mergedOptions.id)) throw new Error(`Overlay with ID: ${mergedOptions.id} already exists`);
      let overlayRef = this._overlay.create({ positionStrategy: mergedOptions.positionStrategy ?? (mergedOptions.attachTo && mergedOptions.attachPositions.length ? this._positionBuilder.flexibleConnectedTo(mergedOptions.attachTo).withPositions(mergedOptions.attachPositions) : this._positionBuilder.global().centerHorizontally().centerVertically()), scrollStrategy: mergedOptions.scrollStrategy === "close" ? this._scrollStrategies.close() : mergedOptions.scrollStrategy === "reposition" ? this._scrollStrategies.reposition() : mergedOptions.scrollStrategy ?? this._scrollStrategies.block(), hasBackdrop: mergedOptions.hasBackdrop, panelClass: mergedOptions.panelClass, backdropClass: mergedOptions.backdropClass, direction: mergedOptions.direction }), destroyed = new Subject(), brnOverlayRef = new BrnOverlayRef(overlayRef, this._injector, overlayId, mergedOptions, () => {
        destroyed.next(), destroyed.complete(), this._openOverlayIds.delete(mergedOptions.id), this._removeFromStack(overlayRef);
      }), contextOrData = __spreadProps(__spreadValues({}, context3), { close: (result = void 0) => brnOverlayRef.close(result) }), portalInjector = Injector.create({ parent: vcr?.injector ?? this._injector, providers: this._createProviders(brnOverlayRef, contextOrData, mergedOptions) });
      this._configureElement(overlayRef, mergedOptions), this._openOverlayIds.add(mergedOptions.id), this._overlayStack.push(overlayRef), this._connectDismissalEvents(brnOverlayRef, overlayRef, destroyed), overlayRef.detachments().pipe(takeUntil(destroyed)).subscribe(() => brnOverlayRef.forceClose());
      try {
        if (content instanceof TemplateRef) {
          if (!vcr) throw new Error("A ViewContainerRef is required to open an overlay from a TemplateRef");
          overlayRef.attach(new TemplatePortal(content, vcr, { $implicit: contextOrData }, portalInjector));
        } else overlayRef.attach(new ComponentPortal(content, vcr, portalInjector));
      } catch (error) {
        throw brnOverlayRef.forceClose(), error;
      }
      return mergedOptions.autoFocus && this._focusInitialElement(overlayRef, destroyed), brnOverlayRef;
    }
    _focusInitialElement(overlayRef, destroyed) {
      let cancelled = false;
      destroyed.subscribe(() => cancelled = true), afterNextRender(() => {
        if (cancelled) return;
        let root = overlayRef.overlayElement;
        if (!root) return;
        this._firstTabbableElement(root)?.focus();
      }, { injector: this._injector });
    }
    _firstTabbableElement(root) {
      let candidates = root.querySelectorAll('a[href], button, input, textarea, select, [tabindex], [contenteditable="true"]');
      for (let candidate of Array.from(candidates)) if (this._interactivityChecker.isTabbable(candidate)) return candidate;
      return null;
    }
    _createProviders(ref, context3, options) {
      let providers = [{ provide: BrnOverlayRef, useValue: ref }, { provide: BRN_OVERLAY_DATA, useValue: context3 }];
      return options.providers && providers.push(...typeof options.providers == "function" ? options.providers() : options.providers), providers;
    }
    _configureElement(overlayRef, options) {
      let element = overlayRef.overlayElement;
      element.id = options.id, options.role && (element.tabIndex = -1, element.setAttribute("role", options.role));
    }
    _connectDismissalEvents(ref, overlayRef, destroyed) {
      merge(overlayRef.outsidePointerEvents().pipe(map((event) => ({ event, reason: "outside" }))), overlayRef.backdropClick().pipe(map((event) => ({ event, reason: "backdrop" }))), overlayRef.keydownEvents().pipe(filter((event) => event.key === "Escape"), map((event) => ({ event, reason: "escape" })))).pipe(takeUntil(destroyed)).subscribe(({ event, reason }) => this._requestDismissal(ref, overlayRef, reason, event));
    }
    _requestDismissal(ref, overlayRef, reason, event) {
      this._overlayStack.at(-1) === overlayRef && ref.dismiss(reason, event.target) && reason === "escape" && event.preventDefault();
    }
    _removeFromStack(overlayRef) {
      let index = this._overlayStack.indexOf(overlayRef);
      index !== -1 && this._overlayStack.splice(index, 1);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnOverlayService2)();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: BrnOverlayService2, factory: BrnOverlayService2.\u0275fac, providedIn: "root" });
  }
  return BrnOverlayService2;
})(), overlayIdSequence = 0, BrnOverlay = (() => {
  class BrnOverlay2 {
    _overlayService = inject2(BrnOverlayService);
    _destroyRef = inject2(DestroyRef);
    _vcr = inject2(ViewContainerRef);
    _positionBuilder = inject2(OverlayPositionBuilder);
    _scrollStrategies = inject2(ScrollStrategyOptions);
    _injector = inject2(Injector);
    _directionality = inject2(Directionality);
    _document = inject2(DOCUMENT);
    _defaultOptions = this.getDefaultOptions();
    _overlayRef = signal(void 0);
    _origin = signal(void 0);
    _panelClass = signal(void 0);
    _backdropClass = signal(void 0);
    _content;
    _destroyed = false;
    _resolvedBackdropClass = computed(() => this._backdropClass() ?? this._defaultOptions.backdropClass);
    _resolvedPanelClass = computed(() => this._panelClass() ?? this._content?.panelClass() ?? this._defaultOptions.panelClass);
    closed = output();
    stateChanged = output();
    stateComputed = computed(() => this._overlayRef()?.state() ?? "closed");
    id = input(`brn-overlay-${++overlayIdSequence}`);
    state = input(null);
    role = input(this._defaultOptions.role);
    hasBackdrop = input(this._defaultOptions.hasBackdrop, { transform: booleanAttribute });
    positionStrategy = input(this._defaultOptions.positionStrategy);
    scrollStrategy = input(this._defaultOptions.scrollStrategy);
    closeOnOutsidePointerEvents = input(this._defaultOptions.closeOnOutsidePointerEvents, { transform: booleanAttribute });
    attachTo = input(this._defaultOptions.attachTo);
    attachPositions = input(this._defaultOptions.attachPositions);
    disableClose = input(this._defaultOptions.disableClose, { transform: booleanAttribute });
    autoFocus = input(this._defaultOptions.autoFocus, { transform: booleanAttribute });
    _options = computed(() => ({ id: this.id(), role: this.role(), direction: this._directionality.valueSignal(), hasBackdrop: this.hasBackdrop(), positionStrategy: this.getPositionStrategy(), scrollStrategy: this.getScrollStrategy(), closeOnOutsidePointerEvents: this.closeOnOutsidePointerEvents(), attachTo: this.getAttachTo(), attachPositions: this.getAttachPositions(), disableClose: this.disableClose(), autoFocus: this.autoFocus(), backdropClass: cssClassesToArray(this._resolvedBackdropClass()), panelClass: cssClassesToArray(this._resolvedPanelClass()) }));
    constructor() {
      this._destroyRef.onDestroy(() => this._destroyed = true), this._destroyRef.onDestroy(() => this._overlayRef()?.forceClose()), this._syncPanelClass(), this._syncBackdropClass(), afterNextRender(() => {
        effect(() => {
          let state = this.state();
          state === "open" && untracked2(() => this.open()), state === "closed" && untracked2(() => this.close());
        }, { injector: this._injector });
      });
    }
    getDefaultOptions() {
      return injectBrnOverlayDefaultOptions();
    }
    open() {
      if (!this._content) return;
      let currentRef = this._overlayRef();
      if (currentRef) {
        currentRef.reopen();
        return;
      }
      let elementToRestoreFocusTo = this._document.activeElement, overlayRef = this._overlayService.open(this._content.template, this._vcr, this._content.context() ?? {}, this._options());
      this._overlayRef.set(overlayRef), overlayRef.stateChanged$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((state) => {
        this._destroyed || this.stateChanged.emit(state);
      }), overlayRef.closed$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((result) => {
        this._overlayRef() === overlayRef && this._overlayRef.set(void 0), this._restoreFocus(elementToRestoreFocusTo), this._destroyed || this.closed.emit(result);
      });
    }
    close(result) {
      this._overlayRef()?.close(result);
    }
    toggle(result) {
      this.stateComputed() === "open" ? this.close(result) : this.open();
    }
    registerContent(template, context3, panelClass) {
      this._content = { template, context: context3, panelClass };
    }
    setOrigin(origin) {
      this._origin.set(origin);
    }
    setOverlayClass(overlayClass) {
      this._backdropClass.set(overlayClass), this._overlayRef()?.setBackdropClass(overlayClass);
    }
    setPanelClass(panelClass) {
      this._panelClass.set(panelClass), this._overlayRef()?.setPanelClass(panelClass);
    }
    updatePosition() {
      this._overlayRef()?.updatePosition();
    }
    getAttachTo() {
      return this.attachTo() ?? this._origin();
    }
    getAttachPositions() {
      return this.attachPositions();
    }
    getPositionStrategy() {
      return this.positionStrategy();
    }
    getScrollStrategy() {
      let strategy = this.scrollStrategy();
      return strategy === "close" ? this._scrollStrategies.close() : strategy === "reposition" ? this._scrollStrategies.reposition() : strategy;
    }
    _restoreFocus(element) {
      let HTMLElementCtor = this._document.defaultView?.HTMLElement;
      if (!HTMLElementCtor || !(element instanceof HTMLElementCtor) || element === this._document.body || !element.isConnected) return;
      let activeElement = this._document.activeElement;
      (activeElement === this._document.body || !activeElement || !activeElement.isConnected) && element.focus({ preventScroll: true });
    }
    _syncPanelClass() {
      effect(() => {
        let overlayRef = this._overlayRef();
        if (!overlayRef) return;
        let panelClass = this._resolvedPanelClass();
        untracked2(() => overlayRef.setPanelClass(panelClass));
      }, { injector: this._injector });
    }
    _syncBackdropClass() {
      effect(() => {
        let overlayRef = this._overlayRef();
        if (!overlayRef) return;
        let backdropClass = this._resolvedBackdropClass();
        untracked2(() => overlayRef.setBackdropClass(backdropClass));
      }, { injector: this._injector });
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnOverlay2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnOverlay2, selectors: [["", "brnOverlay", ""], ["brn-overlay"]], inputs: { id: [1, "id"], state: [1, "state"], role: [1, "role"], hasBackdrop: [1, "hasBackdrop"], positionStrategy: [1, "positionStrategy"], scrollStrategy: [1, "scrollStrategy"], closeOnOutsidePointerEvents: [1, "closeOnOutsidePointerEvents"], attachTo: [1, "attachTo"], attachPositions: [1, "attachPositions"], disableClose: [1, "disableClose"], autoFocus: [1, "autoFocus"] }, outputs: { closed: "closed", stateChanged: "stateChanged" }, exportAs: ["brnOverlay"] });
  }
  return BrnOverlay2;
})();
var BrnOverlayContent = (() => {
  class BrnOverlayContent2 {
    _brnOverlay = inject2(BrnOverlay, { optional: true });
    _brnOverlayRef = inject2(BrnOverlayRef, { optional: true });
    _template = inject2(TemplateRef);
    state = computed(() => this._brnOverlay?.stateComputed() ?? this._brnOverlayRef?.state() ?? "closed");
    className = input(void 0, { alias: "class" });
    context = input(void 0);
    constructor() {
      this._brnOverlay?.registerContent(this._template, this.context, this.className);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnOverlayContent2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnOverlayContent2, selectors: [["", "brnOverlayContent", ""]], inputs: { className: [1, "class", "className"], context: [1, "context"] }, features: [\u0275\u0275ProvidersFeature([provideExposesStateProviderExisting((() => BrnOverlayContent2))])] });
  }
  return BrnOverlayContent2;
})(), triggerIdSequence = 0, BrnOverlayTrigger = (() => {
  class BrnOverlayTrigger2 {
    _injectedOverlay = inject2(BrnOverlay, { optional: true });
    _overlayRef = inject2(BrnOverlayRef, { optional: true });
    id = input(`brn-overlay-trigger-${++triggerIdSequence}`);
    type = input("button");
    brnOverlayTriggerFor = input(void 0);
    state = computed(() => this.getOverlay()?.stateComputed() ?? this._overlayRef?.state() ?? "closed");
    overlayId = computed(() => this.getOverlay()?.id() ?? this._overlayRef?.id ?? null);
    getOverlay() {
      return this.brnOverlayTriggerFor() ?? this._injectedOverlay ?? void 0;
    }
    open() {
      this.getOverlay()?.open();
    }
    toggle() {
      this.getOverlay()?.toggle();
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnOverlayTrigger2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnOverlayTrigger2, selectors: [["button", "brnOverlayTrigger", ""], ["button", "brnOverlayTriggerFor", ""]], hostVars: 5, hostBindings: function(rf, ctx) {
      rf & 1 && \u0275\u0275listener("click", function() {
        return ctx.toggle();
      }), rf & 2 && (\u0275\u0275domProperty("id", ctx.id())("type", ctx.type()), \u0275\u0275attribute("aria-expanded", ctx.state() === "open" ? "true" : "false")("data-state", ctx.state())("aria-controls", ctx.overlayId()));
    }, inputs: { id: [1, "id"], type: [1, "type"], brnOverlayTriggerFor: [1, "brnOverlayTriggerFor"] }, exportAs: ["brnOverlayTrigger"] });
  }
  return BrnOverlayTrigger2;
})();
var defaultConfig = { align: "center", sideOffset: 0, offsetX: 0 }, BrnPopoverConfigToken = new InjectionToken("BrnPopoverConfig");
function injectBrnPopoverConfig() {
  return inject2(BrnPopoverConfigToken, { optional: true }) ?? defaultConfig;
}
var BRN_POPOVER_OVERLAY_DEFAULT_OPTIONS = __spreadProps(__spreadValues({}, defaultOptions), { autoFocus: true, closeOnOutsidePointerEvents: true, hasBackdrop: false, role: "dialog", scrollStrategy: "reposition" }), BRN_POPOVER_DEFAULT_OPTIONS = new InjectionToken("brn-popover-default-options", { providedIn: "root", factory: () => BRN_POPOVER_OVERLAY_DEFAULT_OPTIONS });
function injectBrnPopoverDefaultOptions() {
  return inject2(BRN_POPOVER_DEFAULT_OPTIONS, { optional: true }) ?? BRN_POPOVER_OVERLAY_DEFAULT_OPTIONS;
}
var BrnPopover = (() => {
  class BrnPopover2 extends BrnOverlay {
    _config = injectBrnPopoverConfig();
    align = input(this._config.align);
    sideOffset = input(this._config.sideOffset, { transform: numberAttribute });
    offsetX = input(this._config.offsetX, { transform: numberAttribute });
    getDefaultOptions() {
      return injectBrnPopoverDefaultOptions();
    }
    getAttachPositions() {
      let align = this.align(), sideOffset = this.sideOffset(), offsetX = this.offsetX(), positionsFor = (alignment) => [{ originX: alignment, originY: "bottom", overlayX: alignment, overlayY: "top", offsetX, offsetY: sideOffset }, { originX: alignment, originY: "top", overlayX: alignment, overlayY: "bottom", offsetX, offsetY: -sideOffset }], opposite = align === "start" ? "end" : align === "end" ? "start" : null;
      return opposite ? [...positionsFor(align), ...positionsFor(opposite)] : positionsFor(align);
    }
    getPositionStrategy() {
      let attachTo = this.getAttachTo();
      return attachTo ? this._positionBuilder.flexibleConnectedTo(attachTo).withPositions(this.getAttachPositions()).withPush(false) : super.getPositionStrategy();
    }
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275BrnPopover_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275BrnPopover_BaseFactory || (\u0275BrnPopover_BaseFactory = \u0275\u0275getInheritedFactory(BrnPopover2)))(__ngFactoryType__ || BrnPopover2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnPopover2, selectors: [["", "brnPopover", ""], ["brn-popover"]], inputs: { align: [1, "align"], sideOffset: [1, "sideOffset"], offsetX: [1, "offsetX"] }, exportAs: ["brnPopover"], features: [\u0275\u0275ProvidersFeature([{ provide: BrnOverlay, useExisting: forwardRef((() => BrnPopover2)) }, provideBrnOverlayDefaultOptions(BRN_POPOVER_OVERLAY_DEFAULT_OPTIONS)]), \u0275\u0275InheritDefinitionFeature] });
  }
  return BrnPopover2;
})(), BrnPopoverContent = (() => {
  class BrnPopoverContent2 extends BrnOverlayContent {
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275BrnPopoverContent_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275BrnPopoverContent_BaseFactory || (\u0275BrnPopoverContent_BaseFactory = \u0275\u0275getInheritedFactory(BrnPopoverContent2)))(__ngFactoryType__ || BrnPopoverContent2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnPopoverContent2, selectors: [["", "brnPopoverContent", ""]], features: [\u0275\u0275ProvidersFeature([provideExposesStateProviderExisting((() => BrnPopoverContent2))]), \u0275\u0275InheritDefinitionFeature] });
  }
  return BrnPopoverContent2;
})(), BrnPopoverTrigger = (() => {
  class BrnPopoverTrigger2 extends BrnOverlayTrigger {
    _host = inject2(ElementRef, { host: true });
    brnPopoverTriggerFor = input(void 0);
    getOverlay() {
      return this.brnPopoverTriggerFor() ?? super.getOverlay();
    }
    open() {
      let popover = this.getOverlay();
      popover && (popover.setOrigin(this._host.nativeElement), popover.open());
    }
    toggle() {
      let popover = this.getOverlay();
      popover && (popover.setOrigin(this._host.nativeElement), popover.toggle());
    }
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275BrnPopoverTrigger_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275BrnPopoverTrigger_BaseFactory || (\u0275BrnPopoverTrigger_BaseFactory = \u0275\u0275getInheritedFactory(BrnPopoverTrigger2)))(__ngFactoryType__ || BrnPopoverTrigger2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnPopoverTrigger2, selectors: [["button", "brnPopoverTrigger", ""], ["button", "brnPopoverTriggerFor", ""]], hostAttrs: ["aria-haspopup", "dialog"], hostVars: 5, hostBindings: function(rf, ctx) {
      rf & 2 && (\u0275\u0275domProperty("id", ctx.id())("type", ctx.type()), \u0275\u0275attribute("aria-expanded", ctx.state() === "open" ? "true" : "false")("data-state", ctx.state())("aria-controls", ctx.overlayId()));
    }, inputs: { brnPopoverTriggerFor: [1, "brnPopoverTriggerFor"] }, features: [\u0275\u0275InheritDefinitionFeature] });
  }
  return BrnPopoverTrigger2;
})();
var _c02 = [[["", "denPopoverTrigger", ""]], "*"], _c12 = ["[denPopoverTrigger]", "*"];
function DenPopover_div_3_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "div", 3), \u0275\u0275projection(1, 1), \u0275\u0275elementEnd());
}
var DenPopover = class _DenPopover {
  label = input.required();
  align = input("end");
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenPopover)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenPopover, selectors: [["den-popover"]], inputs: { label: [1, "label"], align: [1, "align"] }, ngContentSelectors: _c12, decls: 4, vars: 2, consts: [["sideOffset", "6", 3, "align"], ["brnPopoverTrigger", "", "type", "button", 1, "trigger"], ["class", "panel", 4, "brnPopoverContent"], [1, "panel"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275projectionDef(_c02), \u0275\u0275elementStart(0, "brn-popover", 0)(1, "button", 1), \u0275\u0275projection(2), \u0275\u0275elementEnd(), \u0275\u0275template(3, DenPopover_div_3_Template, 2, 0, "div", 2), \u0275\u0275elementEnd()), rf & 2 && (\u0275\u0275property("align", ctx.align()), \u0275\u0275advance(), \u0275\u0275attribute("aria-label", ctx.label()));
  }, dependencies: [BrnPopover, BrnPopoverTrigger, BrnPopoverContent], styles: [".trigger[_ngcontent-%COMP%]{padding:2px 8px;font:inherit;font-size:11px;color:var(--%NS%den-fg);background:transparent;border:2px solid var(--%NS%den-ink);cursor:pointer}.trigger[_ngcontent-%COMP%]:hover, .trigger[_ngcontent-%COMP%]:focus-visible{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-ink);outline:none}.panel[_ngcontent-%COMP%]{min-width:240px;max-width:min(360px,90vw);max-height:60vh;overflow-y:auto;padding:8px;color:var(--%NS%den-fg);background:var(--%NS%den-paper);border:3px solid var(--%NS%den-ink);box-shadow:4px 4px 0 var(--%NS%den-shadow)}"] });
};
var _c03 = ["viewport"], _c13 = ["track"], _c2 = ["*"];
function DenScrollStrip_Conditional_1_Template(rf, ctx) {
  if (rf & 1) {
    let _r1 = \u0275\u0275getCurrentView();
    \u0275\u0275domElementStart(0, "button", 7), \u0275\u0275domListener("click", function() {
      \u0275\u0275restoreView(_r1);
      let ctx_r1 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r1.scrollByPage(-1));
    }), \u0275\u0275text(1, " \u25C0 "), \u0275\u0275domElementEnd();
  }
}
function DenScrollStrip_Conditional_7_Template(rf, ctx) {
  if (rf & 1) {
    let _r3 = \u0275\u0275getCurrentView();
    \u0275\u0275domElementStart(0, "button", 8), \u0275\u0275domListener("click", function() {
      \u0275\u0275restoreView(_r3);
      let ctx_r1 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r1.scrollByPage(1));
    }), \u0275\u0275text(1, " \u25B6 "), \u0275\u0275domElementEnd();
  }
}
var DenScrollStrip = class _DenScrollStrip {
  label = input.required();
  canScrollLeft = signal(false);
  canScrollRight = signal(false);
  viewport = viewChild.required("viewport");
  track = viewChild.required("track");
  constructor() {
    let destroyRef = inject2(DestroyRef);
    afterNextRender(() => {
      let observer = new ResizeObserver(() => this.updateArrows());
      observer.observe(this.viewport().nativeElement), observer.observe(this.track().nativeElement), destroyRef.onDestroy(() => observer.disconnect()), this.updateArrows();
    });
  }
  reveal(element) {
    let viewport = this.viewport().nativeElement, margin = 8, left = element.offsetLeft, right = left + element.offsetWidth;
    left - margin < viewport.scrollLeft ? viewport.scrollTo({ left: left - margin, behavior: "smooth" }) : right + margin > viewport.scrollLeft + viewport.clientWidth && viewport.scrollTo({ left: right + margin - viewport.clientWidth, behavior: "smooth" });
  }
  scrollByPage(direction) {
    let element = this.viewport().nativeElement;
    element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: "smooth" });
  }
  onWheel(event) {
    let element = this.viewport().nativeElement;
    Math.abs(event.deltaY) <= Math.abs(event.deltaX) || element.scrollWidth <= element.clientWidth || (event.preventDefault(), element.scrollBy({ left: event.deltaY }));
  }
  updateArrows() {
    let { scrollLeft, scrollWidth, clientWidth } = this.viewport().nativeElement;
    this.canScrollLeft.set(scrollLeft > 1), this.canScrollRight.set(scrollLeft + clientWidth < scrollWidth - 1);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenScrollStrip)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenScrollStrip, selectors: [["den-scroll-strip"]], viewQuery: function(rf, ctx) {
    rf & 1 && \u0275\u0275viewQuerySignal(ctx.viewport, _c03, 5)(ctx.track, _c13, 5), rf & 2 && \u0275\u0275queryAdvance(2);
  }, inputs: { label: [1, "label"] }, ngContentSelectors: _c2, decls: 8, vars: 7, consts: [["viewport", ""], ["track", ""], [1, "strip"], ["type", "button", "aria-label", "Scroll left", 1, "strip__arrow", "strip__arrow--left"], ["role", "region", "tabindex", "0", 1, "strip__viewport", 3, "scroll", "wheel"], [1, "strip__track"], ["type", "button", "aria-label", "Scroll right", 1, "strip__arrow", "strip__arrow--right"], ["type", "button", "aria-label", "Scroll left", 1, "strip__arrow", "strip__arrow--left", 3, "click"], ["type", "button", "aria-label", "Scroll right", 1, "strip__arrow", "strip__arrow--right", 3, "click"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275projectionDef(), \u0275\u0275domElementStart(0, "div", 2), \u0275\u0275conditionalCreate(1, DenScrollStrip_Conditional_1_Template, 2, 0, "button", 3), \u0275\u0275domElementStart(2, "div", 4, 0), \u0275\u0275domListener("scroll", function() {
      return ctx.updateArrows();
    })("wheel", function($event) {
      return ctx.onWheel($event);
    }), \u0275\u0275domElementStart(4, "div", 5, 1), \u0275\u0275projection(6), \u0275\u0275domElementEnd()(), \u0275\u0275conditionalCreate(7, DenScrollStrip_Conditional_7_Template, 2, 0, "button", 6), \u0275\u0275domElementEnd()), rf & 2 && (\u0275\u0275classProp("strip--left", ctx.canScrollLeft())("strip--right", ctx.canScrollRight()), \u0275\u0275advance(), \u0275\u0275conditional(ctx.canScrollLeft() ? 1 : -1), \u0275\u0275advance(), \u0275\u0275attribute("aria-label", ctx.label()), \u0275\u0275advance(5), \u0275\u0275conditional(ctx.canScrollRight() ? 7 : -1));
  }, styles: ["[_nghost-%COMP%]{display:block;min-width:0;contain:inline-size}.strip[_ngcontent-%COMP%]{position:relative}.strip__viewport[_ngcontent-%COMP%]{position:relative;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}.strip__viewport[_ngcontent-%COMP%]::-webkit-scrollbar{display:none}.strip__viewport[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%den-accent);outline-offset:-2px}.strip--left[_ngcontent-%COMP%]   .strip__viewport[_ngcontent-%COMP%]{-webkit-mask-image:linear-gradient(to right,transparent,#000 40px);mask-image:linear-gradient(to right,transparent,#000 40px)}.strip--right[_ngcontent-%COMP%]   .strip__viewport[_ngcontent-%COMP%]{-webkit-mask-image:linear-gradient(to left,transparent,#000 40px);mask-image:linear-gradient(to left,transparent,#000 40px)}.strip--left.strip--right[_ngcontent-%COMP%]   .strip__viewport[_ngcontent-%COMP%]{-webkit-mask-image:linear-gradient(to right,transparent,#000 40px,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(to right,transparent,#000 40px,#000 calc(100% - 40px),transparent)}.strip__track[_ngcontent-%COMP%]{display:inline-flex;gap:6px;padding:6px 8px;white-space:nowrap}.strip__arrow[_ngcontent-%COMP%]{position:absolute;top:50%;z-index:1;width:26px;height:26px;padding:0;font:inherit;font-size:11px;color:var(--%NS%den-bubble-bg);background:var(--%NS%den-bubble-fg);border:2px solid var(--%NS%den-bubble-fg);translate:0 -50%;cursor:pointer}.strip__arrow[_ngcontent-%COMP%]:hover, .strip__arrow[_ngcontent-%COMP%]:focus-visible{background:var(--%NS%den-accent);outline:none}.strip__arrow.strip__arrow--left[_ngcontent-%COMP%]{left:2px}.strip__arrow.strip__arrow--right[_ngcontent-%COMP%]{right:2px}"] });
};
var DenSearchField = class _DenSearchField {
  value = model("");
  label = input.required();
  placeholder = input("");
  onInput(event) {
    this.value.set(event.target.value);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenSearchField)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenSearchField, selectors: [["den-search-field"]], inputs: { value: [1, "value"], label: [1, "label"], placeholder: [1, "placeholder"] }, outputs: { value: "valueChange" }, decls: 1, vars: 3, consts: [["type", "search", 1, "search", 3, "input", "placeholder", "value"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275domElementStart(0, "input", 0), \u0275\u0275domListener("input", function($event) {
      return ctx.onInput($event);
    }), \u0275\u0275domElementEnd()), rf & 2 && (\u0275\u0275domProperty("placeholder", ctx.placeholder())("value", ctx.value()), \u0275\u0275attribute("aria-label", ctx.label()));
  }, styles: ["[_nghost-%COMP%]{display:block}.search[_ngcontent-%COMP%]{width:100%;padding:4px 8px;font:inherit;font-size:12px;color:var(--%NS%den-fg);background:var(--%NS%den-bg);border:2px solid var(--%NS%den-ink)}.search[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%den-accent);outline-offset:1px}"] });
};
var DialogConfig = class {
  viewContainerRef;
  injector;
  id;
  role = "dialog";
  panelClass = "";
  hasBackdrop = true;
  backdropClass = "";
  disableClose = false;
  closePredicate;
  width = "";
  height = "";
  minWidth;
  minHeight;
  maxWidth;
  maxHeight;
  positionStrategy;
  data = null;
  direction;
  ariaDescribedBy = null;
  ariaLabelledBy = null;
  ariaLabel = null;
  ariaModal = false;
  autoFocus = "first-tabbable";
  restoreFocus = true;
  scrollStrategy;
  closeOnNavigation = true;
  closeOnDestroy = true;
  closeOnOverlayDetachments = true;
  disableAnimations = false;
  providers;
  container;
  templateContext;
  bindings;
};
var CdkDialogContainer = (() => {
  class CdkDialogContainer2 extends BasePortalOutlet {
    _elementRef = inject2(ElementRef);
    _focusTrapFactory = inject2(FocusTrapFactory);
    _config;
    _interactivityChecker = inject2(InteractivityChecker);
    _ngZone = inject2(NgZone);
    _focusMonitor = inject2(FocusMonitor);
    _renderer = inject2(Renderer2);
    _changeDetectorRef = inject2(ChangeDetectorRef);
    _injector = inject2(Injector);
    _platform = inject2(Platform);
    _document = inject2(DOCUMENT);
    _portalOutlet;
    _focusTrapped = new Subject();
    _focusTrap = null;
    _elementFocusedBeforeDialogWasOpened = null;
    _closeInteractionType = null;
    _ariaLabelledByQueue = [];
    _isDestroyed = false;
    constructor() {
      super(), this._config = inject2(DialogConfig, { optional: true }) || new DialogConfig(), this._config.ariaLabelledBy && this._ariaLabelledByQueue.push(this._config.ariaLabelledBy);
    }
    _addAriaLabelledBy(id) {
      this._ariaLabelledByQueue.push(id), this._changeDetectorRef.markForCheck();
    }
    _removeAriaLabelledBy(id) {
      let index = this._ariaLabelledByQueue.indexOf(id);
      index > -1 && (this._ariaLabelledByQueue.splice(index, 1), this._changeDetectorRef.markForCheck());
    }
    _contentAttached() {
      this._initializeFocusTrap(), this._captureInitialFocus();
    }
    _captureInitialFocus() {
      this._trapFocus();
    }
    ngOnDestroy() {
      this._focusTrapped.complete(), this._isDestroyed = true, this._restoreFocus();
    }
    attachComponentPortal(portal) {
      this._portalOutlet.hasAttached();
      let result = this._portalOutlet.attachComponentPortal(portal);
      return this._contentAttached(), result;
    }
    attachTemplatePortal(portal) {
      this._portalOutlet.hasAttached();
      let result = this._portalOutlet.attachTemplatePortal(portal);
      return this._contentAttached(), result;
    }
    attachDomPortal = (portal) => {
      this._portalOutlet.hasAttached();
      let result = this._portalOutlet.attachDomPortal(portal);
      return this._contentAttached(), result;
    };
    _recaptureFocus() {
      this._containsFocus() || this._trapFocus();
    }
    _forceFocus(element, options) {
      this._interactivityChecker.isFocusable(element) || (element.tabIndex = -1, this._ngZone.runOutsideAngular(() => {
        let callback = () => {
          deregisterBlur(), deregisterMousedown(), element.removeAttribute("tabindex");
        }, deregisterBlur = this._renderer.listen(element, "blur", callback), deregisterMousedown = this._renderer.listen(element, "mousedown", callback);
      })), element.focus(options);
    }
    _focusByCssSelector(selector, options) {
      let elementToFocus = this._elementRef.nativeElement.querySelector(selector);
      elementToFocus && this._forceFocus(elementToFocus, options);
    }
    _trapFocus(options) {
      this._isDestroyed || afterNextRender(() => {
        let element = this._elementRef.nativeElement;
        switch (this._config.autoFocus) {
          case false:
          case "dialog":
            this._containsFocus() || element.focus(options);
            break;
          case true:
          case "first-tabbable":
            this._focusTrap?.focusInitialElement(options) || this._focusDialogContainer(options);
            break;
          case "first-heading":
            this._focusByCssSelector('h1, h2, h3, h4, h5, h6, [role="heading"]', options);
            break;
          default:
            this._focusByCssSelector(this._config.autoFocus, options);
            break;
        }
        this._focusTrapped.next();
      }, { injector: this._injector });
    }
    _restoreFocus() {
      let focusConfig = this._config.restoreFocus, focusTargetElement = null;
      if (typeof focusConfig == "string" ? focusTargetElement = this._document.querySelector(focusConfig) : typeof focusConfig == "boolean" ? focusTargetElement = focusConfig ? this._elementFocusedBeforeDialogWasOpened : null : focusConfig && (focusTargetElement = focusConfig), this._config.restoreFocus && focusTargetElement && typeof focusTargetElement.focus == "function") {
        let activeElement = _getFocusedElementPierceShadowDom(), element = this._elementRef.nativeElement;
        (!activeElement || activeElement === this._document.body || activeElement === element || element.contains(activeElement)) && (this._focusMonitor ? (this._focusMonitor.focusVia(focusTargetElement, this._closeInteractionType), this._closeInteractionType = null) : focusTargetElement.focus());
      }
      this._focusTrap && this._focusTrap.destroy();
    }
    _focusDialogContainer(options) {
      this._elementRef.nativeElement.focus?.(options);
    }
    _containsFocus() {
      let element = this._elementRef.nativeElement, activeElement = _getFocusedElementPierceShadowDom();
      return element === activeElement || element.contains(activeElement);
    }
    _initializeFocusTrap() {
      this._platform.isBrowser && (this._focusTrap = this._focusTrapFactory.create(this._elementRef.nativeElement), this._document && (this._elementFocusedBeforeDialogWasOpened = _getFocusedElementPierceShadowDom()));
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || CdkDialogContainer2)();
    };
    static \u0275cmp = (function() {
      function CdkDialogContainer_ng_template_0_Template(rf, ctx) {
      }
      return \u0275\u0275defineComponent({ type: CdkDialogContainer2, selectors: [["cdk-dialog-container"]], viewQuery: function(rf, ctx) {
        if (rf & 1 && \u0275\u0275viewQuery(CdkPortalOutlet, 7), rf & 2) {
          let _t;
          \u0275\u0275queryRefresh(_t = \u0275\u0275loadQuery()) && (ctx._portalOutlet = _t.first);
        }
      }, hostAttrs: ["tabindex", "-1", 1, "cdk-dialog-container"], hostVars: 6, hostBindings: function(rf, ctx) {
        rf & 2 && \u0275\u0275attribute("id", ctx._config.id || null)("role", ctx._config.role)("aria-modal", ctx._config.ariaModal)("aria-labelledby", ctx._config.ariaLabel ? null : ctx._ariaLabelledByQueue[0])("aria-label", ctx._config.ariaLabel)("aria-describedby", ctx._config.ariaDescribedBy || null);
      }, features: [\u0275\u0275InheritDefinitionFeature], decls: 1, vars: 0, consts: [["cdkPortalOutlet", ""]], template: function(rf, ctx) {
        rf & 1 && \u0275\u0275template(0, CdkDialogContainer_ng_template_0_Template, 0, 0, "ng-template", 0);
      }, dependencies: [CdkPortalOutlet], styles: [`.cdk-dialog-container {
  display: block;
  width: 100%;
  height: 100%;
  min-height: inherit;
  max-height: inherit;
}
`], encapsulation: 2, changeDetection: 1 });
    })();
  }
  return CdkDialogContainer2;
})(), DialogRef = class {
  overlayRef;
  config;
  componentInstance = null;
  componentRef = null;
  containerInstance;
  disableClose;
  closed = new Subject();
  backdropClick;
  keydownEvents;
  outsidePointerEvents;
  id;
  _detachSubscription;
  constructor(overlayRef, config2) {
    this.overlayRef = overlayRef, this.config = config2, this.disableClose = config2.disableClose, this.backdropClick = overlayRef.backdropClick(), this.keydownEvents = overlayRef.keydownEvents(), this.outsidePointerEvents = overlayRef.outsidePointerEvents(), this.id = config2.id, this.keydownEvents.subscribe((event) => {
      event.keyCode === 27 && !this.disableClose && !hasModifierKey(event) && (event.preventDefault(), this.close(void 0, { focusOrigin: "keyboard" }));
    }), this.backdropClick.subscribe(() => {
      !this.disableClose && this._canClose() ? this.close(void 0, { focusOrigin: "mouse" }) : this.containerInstance._recaptureFocus?.();
    }), this._detachSubscription = overlayRef.detachments().subscribe(() => {
      config2.closeOnOverlayDetachments !== false && this.close();
    });
  }
  close(result, options) {
    if (this._canClose(result)) {
      let closedSubject = this.closed;
      this.containerInstance._closeInteractionType = options?.focusOrigin || "program", this._detachSubscription.unsubscribe(), this.overlayRef.dispose(), closedSubject.next(result), closedSubject.complete(), this.componentInstance = this.containerInstance = null;
    }
  }
  updatePosition() {
    return this.overlayRef.updatePosition(), this;
  }
  updateSize(width = "", height = "") {
    return this.overlayRef.updateSize({ width, height }), this;
  }
  addPanelClass(classes) {
    return this.overlayRef.addPanelClass(classes), this;
  }
  removePanelClass(classes) {
    return this.overlayRef.removePanelClass(classes), this;
  }
  _canClose(result) {
    let config2 = this.config;
    return !!this.containerInstance && (!config2.closePredicate || config2.closePredicate(result, config2, this.componentInstance));
  }
}, DIALOG_SCROLL_STRATEGY = new InjectionToken("DialogScrollStrategy", { providedIn: "root", factory: () => {
  let injector = inject2(Injector);
  return () => createBlockScrollStrategy(injector);
} }), DIALOG_DATA = new InjectionToken("DialogData"), DEFAULT_DIALOG_CONFIG = new InjectionToken("DefaultDialogConfig");
function getDirectionality(value) {
  let valueSignal = signal(value), change = new EventEmitter();
  return { valueSignal, get value() {
    return valueSignal();
  }, change, ngOnDestroy() {
    change.complete();
  } };
}
var Dialog = (() => {
  class Dialog2 {
    _injector = inject2(Injector);
    _defaultOptions = inject2(DEFAULT_DIALOG_CONFIG, { optional: true });
    _parentDialog = inject2(Dialog2, { optional: true, skipSelf: true });
    _overlayContainer = inject2(OverlayContainer);
    _idGenerator = inject2(_IdGenerator);
    _openDialogsAtThisLevel = [];
    _afterAllClosedAtThisLevel = new Subject();
    _afterOpenedAtThisLevel = new Subject();
    _ariaHiddenElements = /* @__PURE__ */ new Map();
    _scrollStrategy = inject2(DIALOG_SCROLL_STRATEGY);
    get openDialogs() {
      return this._parentDialog ? this._parentDialog.openDialogs : this._openDialogsAtThisLevel;
    }
    get afterOpened() {
      return this._parentDialog ? this._parentDialog.afterOpened : this._afterOpenedAtThisLevel;
    }
    afterAllClosed = defer(() => this.openDialogs.length ? this._getAfterAllClosed() : this._getAfterAllClosed().pipe(startWith(void 0)));
    open(componentOrTemplateRef, config2) {
      let defaults = this._defaultOptions || new DialogConfig();
      config2 = __spreadValues(__spreadValues({}, defaults), config2), config2.id = config2.id || this._idGenerator.getId("cdk-dialog-"), config2.id && this.getDialogById(config2.id);
      let overlayConfig = this._getOverlayConfig(config2), overlayRef = createOverlayRef(this._injector, overlayConfig), dialogRef = new DialogRef(overlayRef, config2), dialogContainer = this._attachContainer(overlayRef, dialogRef, config2);
      if (dialogRef.containerInstance = dialogContainer, !this.openDialogs.length) {
        let overlayContainer = this._overlayContainer.getContainerElement();
        dialogContainer._focusTrapped ? dialogContainer._focusTrapped.pipe(take(1)).subscribe(() => {
          this._hideNonDialogContentFromAssistiveTechnology(overlayContainer);
        }) : this._hideNonDialogContentFromAssistiveTechnology(overlayContainer);
      }
      return this._attachDialogContent(componentOrTemplateRef, dialogRef, dialogContainer, config2), this.openDialogs.push(dialogRef), dialogRef.closed.subscribe(() => this._removeOpenDialog(dialogRef, true)), this.afterOpened.next(dialogRef), dialogRef;
    }
    closeAll() {
      reverseForEach(this.openDialogs, (dialog) => dialog.close());
    }
    getDialogById(id) {
      return this.openDialogs.find((dialog) => dialog.id === id);
    }
    ngOnDestroy() {
      reverseForEach(this._openDialogsAtThisLevel, (dialog) => {
        dialog.config.closeOnDestroy === false && this._removeOpenDialog(dialog, false);
      }), reverseForEach(this._openDialogsAtThisLevel, (dialog) => dialog.close()), this._afterAllClosedAtThisLevel.complete(), this._afterOpenedAtThisLevel.complete(), this._openDialogsAtThisLevel = [];
    }
    _getOverlayConfig(config2) {
      let state = new OverlayConfig({ positionStrategy: config2.positionStrategy || createGlobalPositionStrategy().centerHorizontally().centerVertically(), scrollStrategy: config2.scrollStrategy || this._scrollStrategy(), panelClass: config2.panelClass, hasBackdrop: config2.hasBackdrop, direction: config2.direction, minWidth: config2.minWidth, minHeight: config2.minHeight, maxWidth: config2.maxWidth, maxHeight: config2.maxHeight, width: config2.width, height: config2.height, disposeOnNavigation: config2.closeOnNavigation, disableAnimations: config2.disableAnimations });
      return config2.backdropClass && (state.backdropClass = config2.backdropClass), state;
    }
    _attachContainer(overlay, dialogRef, config2) {
      let userInjector = config2.injector || config2.viewContainerRef?.injector, providers = [{ provide: DialogConfig, useValue: config2 }, { provide: DialogRef, useValue: dialogRef }, { provide: OverlayRef, useValue: overlay }], containerType;
      config2.container ? typeof config2.container == "function" ? containerType = config2.container : (containerType = config2.container.type, providers.push(...config2.container.providers(config2))) : containerType = CdkDialogContainer;
      let containerPortal = new ComponentPortal(containerType, config2.viewContainerRef, Injector.create({ parent: userInjector || this._injector, providers }));
      return overlay.attach(containerPortal).instance;
    }
    _attachDialogContent(componentOrTemplateRef, dialogRef, dialogContainer, config2) {
      if (componentOrTemplateRef instanceof TemplateRef) {
        let injector = this._createInjector(config2, dialogRef, dialogContainer, void 0), context3 = { $implicit: config2.data, dialogRef };
        config2.templateContext && (context3 = __spreadValues(__spreadValues({}, context3), typeof config2.templateContext == "function" ? config2.templateContext() : config2.templateContext)), dialogContainer.attachTemplatePortal(new TemplatePortal(componentOrTemplateRef, null, context3, injector));
      } else {
        let injector = this._createInjector(config2, dialogRef, dialogContainer, this._injector), contentRef = dialogContainer.attachComponentPortal(new ComponentPortal(componentOrTemplateRef, config2.viewContainerRef, injector, null, config2.bindings));
        dialogRef.componentRef = contentRef, dialogRef.componentInstance = contentRef.instance;
      }
    }
    _createInjector(config2, dialogRef, dialogContainer, fallbackInjector) {
      let userInjector = config2.injector || config2.viewContainerRef?.injector, providers = [{ provide: DIALOG_DATA, useValue: config2.data }, { provide: DialogRef, useValue: dialogRef }];
      return config2.providers && (typeof config2.providers == "function" ? providers.push(...config2.providers(dialogRef, config2, dialogContainer)) : providers.push(...config2.providers)), config2.direction && (!userInjector || !userInjector.get(Directionality, null, { optional: true })) && providers.push({ provide: Directionality, useValue: getDirectionality(config2.direction) }), Injector.create({ parent: userInjector || fallbackInjector, providers });
    }
    _removeOpenDialog(dialogRef, emitEvent) {
      let index = this.openDialogs.indexOf(dialogRef);
      index > -1 && (this.openDialogs.splice(index, 1), this.openDialogs.length || (this._ariaHiddenElements.forEach((previousValue, element) => {
        previousValue ? element.setAttribute("aria-hidden", previousValue) : element.removeAttribute("aria-hidden");
      }), this._ariaHiddenElements.clear(), emitEvent && this._getAfterAllClosed().next()));
    }
    _hideNonDialogContentFromAssistiveTechnology(overlayContainer) {
      if (overlayContainer.parentElement) {
        let siblings = overlayContainer.parentElement.children;
        for (let i = siblings.length - 1; i > -1; i--) {
          let sibling = siblings[i];
          sibling !== overlayContainer && sibling.nodeName !== "SCRIPT" && sibling.nodeName !== "STYLE" && !sibling.hasAttribute("aria-live") && !sibling.hasAttribute("popover") && (this._ariaHiddenElements.set(sibling, sibling.getAttribute("aria-hidden")), sibling.setAttribute("aria-hidden", "true"));
        }
      }
    }
    _getAfterAllClosed() {
      let parent = this._parentDialog;
      return parent ? parent._getAfterAllClosed() : this._afterAllClosedAtThisLevel;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || Dialog2)();
    };
    static \u0275prov = \u0275\u0275defineService({ token: Dialog2, factory: Dialog2.\u0275fac });
  }
  return Dialog2;
})();
function reverseForEach(items, callback) {
  let i = items.length;
  for (; i--; ) callback(items[i]);
}
var defaultOptions2 = { ariaDescribedBy: void 0, ariaLabel: void 0, ariaLabelledBy: void 0, ariaModal: true, attachPositions: [], attachTo: null, autoFocus: "first-tabbable", backdropClass: "", closeOnOutsidePointerEvents: true, disableClose: false, hasBackdrop: true, panelClass: "", positionStrategy: null, restoreFocus: true, role: "dialog", scrollStrategy: null }, BRN_DIALOG_DEFAULT_OPTIONS = new InjectionToken("brn-dialog-default-options", { providedIn: "root", factory: () => defaultOptions2 });
function injectBrnDialogDefaultOptions() {
  return inject2(BRN_DIALOG_DEFAULT_OPTIONS, { optional: true }) ?? defaultOptions2;
}
var BrnDialogRef = class {
  _cdkDialogRef;
  _injector;
  dialogId;
  initialOptions;
  _closing = new Subject();
  closing$ = this._closing.asObservable();
  _closed = new ReplaySubject(1);
  closed$ = this._closed.asObservable();
  _stateChanged = new ReplaySubject(1);
  stateChanged$ = this._stateChanged.asObservable();
  _phase = signal("open");
  phase = this._phase.asReadonly();
  state = computed(() => this._phase() === "open" ? "open" : "closed");
  _closeGeneration = 0;
  _panelClasses;
  _backdropClasses;
  _descriptionIds = /* @__PURE__ */ new Set();
  get open() {
    return this._phase() === "open";
  }
  get id() {
    return this.initialOptions.id;
  }
  constructor(_cdkDialogRef, _injector, dialogId, initialOptions) {
    this._cdkDialogRef = _cdkDialogRef, this._injector = _injector, this.dialogId = dialogId, this.initialOptions = initialOptions, this._panelClasses = cssClassesToArray(initialOptions.panelClass), this._backdropClasses = cssClassesToArray(initialOptions.backdropClass), this._setDataState("open"), this._stateChanged.next("open"), this._cdkDialogRef.closed.subscribe((result) => {
      this._phase.set("closed"), this._closed.next(result), this._closed.complete(), this._closing.complete(), this._stateChanged.complete();
    });
  }
  close(result) {
    if (!this.open) return;
    let generation = ++this._closeGeneration, animationsBeforeClose = new Set(this._getActiveAnimations());
    this._phase.set("closing"), this._setDataState("closed"), this._closing.next(), this._stateChanged.next("closed"), afterNextRender(() => {
      this._finishClose(generation, animationsBeforeClose, result);
    }, { injector: this._injector });
  }
  dismiss(reason) {
    let options = this.initialOptions, isOutsideInteraction = reason === "outside" || reason === "backdrop", outsideCloseAllowed = options.closeOnOutsidePointerEvents;
    return !this.open || options.disableClose || isOutsideInteraction && !outsideCloseAllowed ? false : (this.close(), true);
  }
  reopen() {
    this._phase() === "closing" && (this._closeGeneration++, this._phase.set("open"), this._setDataState("open"), this._stateChanged.next("open"));
  }
  forceClose(result) {
    this._phase() !== "closed" && (this._closeGeneration++, this._phase.set("closed"), this._cdkDialogRef.close(result));
  }
  setPanelClass(panelClass) {
    this._panelClasses.length && this._cdkDialogRef.removePanelClass(this._panelClasses), this._panelClasses = cssClassesToArray(panelClass), this._panelClasses.length && this._cdkDialogRef.addPanelClass(this._panelClasses);
  }
  setOverlayClass(overlayClass) {
    let backdrop = this._cdkDialogRef.overlayRef.backdropElement;
    backdrop && (backdrop.classList.remove(...this._backdropClasses), this._backdropClasses = cssClassesToArray(overlayClass), backdrop.classList.add(...this._backdropClasses));
  }
  updatePosition() {
    this._cdkDialogRef.updatePosition();
  }
  registerDescription(id) {
    this._descriptionIds.add(id), this._syncAriaDescribedBy();
  }
  unregisterDescription(id) {
    this._descriptionIds.delete(id), this._syncAriaDescribedBy();
  }
  _syncAriaDescribedBy() {
    if (this.initialOptions.ariaDescribedBy !== void 0) return;
    let id = this._descriptionIds.size ? [...this._descriptionIds].join(" ") : void 0;
    this._cdkDialogRef.config.ariaDescribedBy = id;
    let container = this._cdkDialogRef.overlayRef.overlayElement.querySelector("cdk-dialog-container");
    id ? container?.setAttribute("aria-describedby", id) : container?.removeAttribute("aria-describedby");
  }
  async _finishClose(generation, animationsBeforeClose, result) {
    if (generation !== this._closeGeneration || this._phase() !== "closing") return;
    let exitAnimations = this._getActiveAnimations().filter((animation) => !animationsBeforeClose.has(animation));
    for (let animation of exitAnimations) animation.effect?.updateTiming({ fill: "forwards" });
    await waitForAnimations(exitAnimations), generation === this._closeGeneration && this._phase() === "closing" && (this._phase.set("closed"), this._cdkDialogRef.close(result));
  }
  _getActiveAnimations() {
    return getActiveElementAnimations([this._cdkDialogRef.overlayRef.overlayElement, this._cdkDialogRef.overlayRef.backdropElement]);
  }
  _setDataState(state) {
    this._cdkDialogRef.overlayRef.overlayElement.setAttribute("data-state", state), this._cdkDialogRef.overlayRef.backdropElement?.setAttribute("data-state", state);
  }
}, dialogSequence = 0;
var BrnDialogService = (() => {
  class BrnDialogService2 {
    _overlayCloseDispatcher = inject2(OverlayOutsideClickDispatcher);
    _cdkDialog = inject2(Dialog);
    _positionBuilder = inject2(OverlayPositionBuilder);
    _scrollStrategies = inject2(ScrollStrategyOptions);
    _injector = inject2(Injector);
    _defaultOptions = injectBrnDialogDefaultOptions();
    open(content, vcr, context3, options) {
      let dialogId = ++dialogSequence, mergedOptions = __spreadProps(__spreadValues(__spreadValues({}, this._defaultOptions), options), { id: options?.id ?? `brn-dialog-${dialogId}` });
      if (this._cdkDialog.getDialogById(mergedOptions.id)) throw new Error(`Dialog with ID: ${mergedOptions.id} already exists`);
      let positionStrategy = mergedOptions.positionStrategy ?? (mergedOptions.attachTo && mergedOptions.attachPositions.length ? this._positionBuilder.flexibleConnectedTo(mergedOptions.attachTo).withPositions(mergedOptions.attachPositions) : this._positionBuilder.global().centerHorizontally().centerVertically()), scrollStrategy = mergedOptions.scrollStrategy === "close" ? this._scrollStrategies.close() : mergedOptions.scrollStrategy === "reposition" ? this._scrollStrategies.reposition() : mergedOptions.scrollStrategy ?? this._scrollStrategies.block(), brnDialogRef, contextOrData = __spreadProps(__spreadValues({}, context3), { close: (result = void 0) => brnDialogRef.close(result) }), cdkDialogRef = this._cdkDialog.open(content, { id: mergedOptions.id, role: mergedOptions.role, viewContainerRef: vcr, templateContext: () => ({ $implicit: contextOrData }), data: contextOrData, direction: mergedOptions.direction, hasBackdrop: mergedOptions.hasBackdrop, panelClass: mergedOptions.panelClass, backdropClass: mergedOptions.backdropClass, positionStrategy, scrollStrategy, restoreFocus: mergedOptions.restoreFocus, disableClose: true, autoFocus: mergedOptions.autoFocus, ariaDescribedBy: mergedOptions.ariaDescribedBy, ariaLabelledBy: mergedOptions.ariaLabelledBy === void 0 ? `brn-dialog-title-${dialogId}` : mergedOptions.ariaLabelledBy, ariaLabel: mergedOptions.ariaLabel, ariaModal: mergedOptions.ariaModal, providers: (dialogRef) => (brnDialogRef = new BrnDialogRef(dialogRef, this._injector, dialogId, mergedOptions), this._createProviders(brnDialogRef, mergedOptions)) });
      return this._connectDismissalEvents(brnDialogRef, cdkDialogRef.overlayRef), brnDialogRef;
    }
    _createProviders(dialogRef, options) {
      let providers = [{ provide: BrnDialogRef, useValue: dialogRef }];
      return options.providers && providers.push(...typeof options.providers == "function" ? options.providers() : options.providers), providers;
    }
    _connectDismissalEvents(dialogRef, overlayRef) {
      let closed$ = dialogRef.closed$;
      overlayRef.outsidePointerEvents().pipe(takeUntil(closed$)).subscribe(() => {
        this._isTopmostOutsideTarget(overlayRef) && dialogRef.dismiss("outside");
      }), overlayRef.backdropClick().pipe(takeUntil(closed$)).subscribe(() => dialogRef.dismiss("backdrop")), overlayRef.keydownEvents().pipe(filter((event) => event.key === "Escape"), takeUntil(closed$)).subscribe((event) => {
        this._overlayCloseDispatcher._attachedOverlays.at(-1) === overlayRef && dialogRef.dismiss("escape") && event.preventDefault();
      });
    }
    _isTopmostOutsideTarget(overlayRef) {
      let overlays = this._overlayCloseDispatcher._attachedOverlays;
      return overlays.indexOf(overlayRef) === overlays.length - 1 || overlays.length > 1 && !this._isNested(overlayRef, overlays.at(-1));
    }
    _isNested(parent, child) {
      let childOrigin = child.getConfig().positionStrategy._origin;
      if (!childOrigin) return false;
      if ("x" in childOrigin && "y" in childOrigin) {
        let rect = parent.hostElement.getBoundingClientRect();
        return childOrigin.x >= rect.left && childOrigin.x <= rect.right && childOrigin.y >= rect.top && childOrigin.y <= rect.bottom;
      }
      let element = childOrigin instanceof ElementRef ? childOrigin.nativeElement : childOrigin;
      return typeof Node < "u" && element instanceof Node ? parent.hostElement.contains(element) : false;
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnDialogService2)();
    };
    static \u0275prov = \u0275\u0275defineInjectable({ token: BrnDialogService2, factory: BrnDialogService2.\u0275fac, providedIn: "root" });
  }
  return BrnDialogService2;
})(), dialogIdSequence = 0, BrnDialog = (() => {
  class BrnDialog2 {
    _dialogService = inject2(BrnDialogService);
    _destroyRef = inject2(DestroyRef);
    _vcr = inject2(ViewContainerRef);
    _positionBuilder = inject2(OverlayPositionBuilder);
    _scrollStrategies = inject2(ScrollStrategyOptions);
    _injector = inject2(Injector);
    _directionality = inject2(Directionality);
    _defaultOptions = injectBrnDialogDefaultOptions();
    _dialogRef = signal(void 0);
    _origin = signal(void 0);
    _panelClass = signal(void 0);
    _backdropClass = signal(void 0);
    _content;
    _destroyed = false;
    _overlayClass;
    _resolvedBackdropClass = computed(() => this._backdropClass() ?? this._overlayClass?.() ?? this._defaultOptions.backdropClass);
    _resolvedPanelClass = computed(() => this._panelClass() ?? this._content?.panelClass() ?? this._defaultOptions.panelClass);
    closed = output();
    stateChanged = output();
    stateComputed = computed(() => this._dialogRef()?.state() ?? "closed");
    id = input(`brn-dialog-${++dialogIdSequence}`);
    state = input(null);
    role = input(this._defaultOptions.role);
    hasBackdrop = input(this._defaultOptions.hasBackdrop, { transform: booleanAttribute });
    positionStrategy = input(this._defaultOptions.positionStrategy);
    scrollStrategy = input(this._defaultOptions.scrollStrategy);
    restoreFocus = input(this._defaultOptions.restoreFocus);
    closeOnOutsidePointerEvents = input(this._defaultOptions.closeOnOutsidePointerEvents, { transform: booleanAttribute });
    attachTo = input(this._defaultOptions.attachTo);
    attachPositions = input(this._defaultOptions.attachPositions);
    autoFocus = input(this._defaultOptions.autoFocus);
    disableClose = input(this._defaultOptions.disableClose, { transform: booleanAttribute });
    ariaDescribedBy = input(this._defaultOptions.ariaDescribedBy, { alias: "aria-describedby" });
    ariaLabelledBy = input(this._defaultOptions.ariaLabelledBy, { alias: "aria-labelledby" });
    ariaLabel = input(this._defaultOptions.ariaLabel, { alias: "aria-label" });
    ariaModal = input(this._defaultOptions.ariaModal, { alias: "aria-modal", transform: booleanAttribute });
    _options = computed(() => ({ id: this.id(), role: this.role(), direction: this._directionality.valueSignal(), hasBackdrop: this.hasBackdrop(), positionStrategy: this.getPositionStrategy(), scrollStrategy: this.getScrollStrategy(), restoreFocus: this.restoreFocus(), closeOnOutsidePointerEvents: this.closeOnOutsidePointerEvents(), attachTo: this.getAttachTo(), attachPositions: this.attachPositions(), autoFocus: this.autoFocus(), disableClose: this.disableClose(), backdropClass: cssClassesToArray(this._resolvedBackdropClass()), panelClass: cssClassesToArray(this._resolvedPanelClass()), ariaDescribedBy: this.ariaDescribedBy(), ariaLabelledBy: this.ariaLabelledBy(), ariaLabel: this.ariaLabel(), ariaModal: this.ariaModal() }));
    constructor() {
      this._destroyRef.onDestroy(() => this._destroyed = true), this._destroyRef.onDestroy(() => this._dialogRef()?.forceClose()), this._syncPanelClass(), this._syncOverlayClass(), afterNextRender(() => {
        effect(() => {
          let state = this.state();
          state === "open" && untracked2(() => this.open()), state === "closed" && untracked2(() => this.close());
        }, { injector: this._injector });
      });
    }
    open() {
      if (!this._content) return;
      let currentRef = this._dialogRef();
      if (currentRef) {
        currentRef.reopen();
        return;
      }
      let dialogRef = this._dialogService.open(this._content.template, this._vcr, this._content.context() ?? {}, this._options());
      this._dialogRef.set(dialogRef), dialogRef.stateChanged$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((state) => {
        this._destroyed || this.stateChanged.emit(state);
      }), dialogRef.closed$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((result) => {
        this._dialogRef() === dialogRef && this._dialogRef.set(void 0), this._destroyed || this.closed.emit(result);
      });
    }
    close(result) {
      this._dialogRef()?.close(result);
    }
    registerContent(template, context3, panelClass) {
      this._content = { template, context: context3, panelClass };
    }
    registerOverlayClass(overlayClass) {
      this._overlayClass = overlayClass;
    }
    setOrigin(origin) {
      this._origin.set(origin);
    }
    setOverlayClass(overlayClass) {
      this._backdropClass.set(overlayClass), this._dialogRef()?.setOverlayClass(overlayClass);
    }
    setPanelClass(panelClass) {
      this._panelClass.set(panelClass), this._dialogRef()?.setPanelClass(panelClass);
    }
    updatePosition() {
      this._dialogRef()?.updatePosition();
    }
    getAttachTo() {
      return this.attachTo() ?? this._origin();
    }
    getPositionStrategy() {
      return this.positionStrategy();
    }
    getScrollStrategy() {
      let strategy = this.scrollStrategy();
      return strategy === "close" ? this._scrollStrategies.close() : strategy === "reposition" ? this._scrollStrategies.reposition() : strategy;
    }
    _syncPanelClass() {
      effect(() => {
        let dialogRef = this._dialogRef();
        if (!dialogRef) return;
        let panelClass = this._resolvedPanelClass();
        untracked2(() => dialogRef.setPanelClass(panelClass));
      }, { injector: this._injector });
    }
    _syncOverlayClass() {
      effect(() => {
        let dialogRef = this._dialogRef();
        if (!dialogRef) return;
        let overlayClass = this._resolvedBackdropClass();
        untracked2(() => dialogRef.setOverlayClass(overlayClass));
      }, { injector: this._injector });
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnDialog2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnDialog2, selectors: [["", "brnDialog", ""], ["brn-dialog"]], inputs: { id: [1, "id"], state: [1, "state"], role: [1, "role"], hasBackdrop: [1, "hasBackdrop"], positionStrategy: [1, "positionStrategy"], scrollStrategy: [1, "scrollStrategy"], restoreFocus: [1, "restoreFocus"], closeOnOutsidePointerEvents: [1, "closeOnOutsidePointerEvents"], attachTo: [1, "attachTo"], attachPositions: [1, "attachPositions"], autoFocus: [1, "autoFocus"], disableClose: [1, "disableClose"], ariaDescribedBy: [1, "aria-describedby", "ariaDescribedBy"], ariaLabelledBy: [1, "aria-labelledby", "ariaLabelledBy"], ariaLabel: [1, "aria-label", "ariaLabel"], ariaModal: [1, "aria-modal", "ariaModal"] }, outputs: { closed: "closed", stateChanged: "stateChanged" }, exportAs: ["brnDialog"] });
  }
  return BrnDialog2;
})(), BrnDialogClose = (() => {
  class BrnDialogClose2 {
    _brnDialogRef = inject2(BrnDialogRef);
    close() {
      this._brnDialogRef.close();
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnDialogClose2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnDialogClose2, selectors: [["button", "brnDialogClose", ""]], hostBindings: function(rf, ctx) {
      rf & 1 && \u0275\u0275listener("click", function() {
        return ctx.close();
      });
    } });
  }
  return BrnDialogClose2;
})(), BrnDialogContent = (() => {
  class BrnDialogContent2 {
    _brnDialog = inject2(BrnDialog, { optional: true });
    _brnDialogRef = inject2(BrnDialogRef, { optional: true });
    _template = inject2(TemplateRef);
    state = computed(() => this._brnDialog?.stateComputed() ?? this._brnDialogRef?.state() ?? "closed");
    className = input(void 0, { alias: "class" });
    context = input(void 0);
    constructor() {
      this._brnDialog?.registerContent(this._template, this.context, this.className);
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnDialogContent2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnDialogContent2, selectors: [["", "brnDialogContent", ""]], inputs: { className: [1, "class", "className"], context: [1, "context"] }, features: [\u0275\u0275ProvidersFeature([provideExposesStateProviderExisting((() => BrnDialogContent2))])] });
  }
  return BrnDialogContent2;
})();
var BrnSheet = (() => {
  class BrnSheet2 extends BrnDialog {
    side = input("top");
    sideState = linkedSignal(this.side);
    getPositionStrategy() {
      switch (this.sideState()) {
        case "bottom":
          return this._positionBuilder.global().bottom();
        case "left":
          return this._positionBuilder.global().left();
        case "right":
          return this._positionBuilder.global().right();
        case "top":
          return this._positionBuilder.global().top();
      }
    }
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275BrnSheet_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275BrnSheet_BaseFactory || (\u0275BrnSheet_BaseFactory = \u0275\u0275getInheritedFactory(BrnSheet2)))(__ngFactoryType__ || BrnSheet2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnSheet2, selectors: [["", "brnSheet", ""], ["brn-sheet"]], inputs: { side: [1, "side"] }, exportAs: ["brnSheet"], features: [\u0275\u0275ProvidersFeature([{ provide: BrnDialog, useExisting: forwardRef((() => BrnSheet2)) }]), \u0275\u0275InheritDefinitionFeature] });
  }
  return BrnSheet2;
})(), BrnSheetClose = (() => {
  class BrnSheetClose2 extends BrnDialogClose {
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275BrnSheetClose_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275BrnSheetClose_BaseFactory || (\u0275BrnSheetClose_BaseFactory = \u0275\u0275getInheritedFactory(BrnSheetClose2)))(__ngFactoryType__ || BrnSheetClose2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnSheetClose2, selectors: [["button", "brnSheetClose", ""]], features: [\u0275\u0275InheritDefinitionFeature] });
  }
  return BrnSheetClose2;
})(), BrnSheetContent = (() => {
  class BrnSheetContent2 extends BrnDialogContent {
    side = inject2(BrnSheet).sideState;
    static \u0275fac = /* @__PURE__ */ (() => {
      let \u0275BrnSheetContent_BaseFactory;
      return function(__ngFactoryType__) {
        return (\u0275BrnSheetContent_BaseFactory || (\u0275BrnSheetContent_BaseFactory = \u0275\u0275getInheritedFactory(BrnSheetContent2)))(__ngFactoryType__ || BrnSheetContent2);
      };
    })();
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnSheetContent2, selectors: [["", "brnSheetContent", ""]], features: [\u0275\u0275ProvidersFeature([provideExposesStateProviderExisting((() => BrnSheetContent2)), provideExposedSideProviderExisting((() => BrnSheetContent2))]), \u0275\u0275InheritDefinitionFeature] });
  }
  return BrnSheetContent2;
})();
var _c04 = [[["", "denSheetHeader", ""]], "*"], _c14 = ["[denSheetHeader]", "*"];
function DenSheet_section_1_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "section", 2)(1, "header", 3)(2, "div", 4), \u0275\u0275projection(3), \u0275\u0275elementEnd(), \u0275\u0275elementStart(4, "button", 5), \u0275\u0275text(5, "\u2715"), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(6, "div", 6), \u0275\u0275projection(7, 1), \u0275\u0275elementEnd()()), rf & 2) {
    let ctx_r0 = \u0275\u0275nextContext();
    \u0275\u0275classProp("sheet--left", ctx_r0.side() === "left");
  }
}
var DenSheet = class _DenSheet {
  open = input.required();
  label = input.required();
  side = input("right");
  closed = output();
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenSheet)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenSheet, selectors: [["den-sheet"]], inputs: { open: [1, "open"], label: [1, "label"], side: [1, "side"] }, outputs: { closed: "closed" }, ngContentSelectors: _c14, decls: 2, vars: 6, consts: [[3, "closed", "side", "state", "hasBackdrop", "closeOnOutsidePointerEvents", "aria-modal", "aria-label"], ["class", "sheet", 3, "sheet--left", 4, "brnSheetContent"], [1, "sheet"], [1, "sheet__header"], [1, "sheet__heading"], ["brnSheetClose", "", "type", "button", "aria-label", "Close panel", 1, "sheet__close"], [1, "sheet__body"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275projectionDef(_c04), \u0275\u0275elementStart(0, "brn-sheet", 0), \u0275\u0275listener("closed", function() {
      return ctx.closed.emit();
    }), \u0275\u0275template(1, DenSheet_section_1_Template, 8, 2, "section", 1), \u0275\u0275elementEnd()), rf & 2 && (\u0275\u0275property("side", ctx.side())("state", ctx.open() ? "open" : "closed")("hasBackdrop", false)("closeOnOutsidePointerEvents", false), \u0275\u0275ariaProperty("aria-modal", false)("aria-label", ctx.label()));
  }, dependencies: [BrnSheet, BrnSheetClose, BrnSheetContent], styles: [".sheet[_ngcontent-%COMP%]{display:grid;grid-template-rows:auto 1fr;width:min(480px,100vw);height:100dvh;color:var(--%NS%den-fg);background:var(--%NS%den-paper);border-left:4px solid var(--%NS%den-ink);box-shadow:-6px 0 color-mix(in srgb,var(--%NS%den-ink) 35%,transparent);animation:_ngcontent-%COMP%_sheet-in .18s steps(3)}.sheet.sheet--left[_ngcontent-%COMP%]{border-left:0;border-right:4px solid var(--%NS%den-ink)}.sheet__header[_ngcontent-%COMP%]{display:flex;align-items:start;gap:12px;padding:12px 12px 12px 16px;color:var(--%NS%den-bar-fg);background:var(--%NS%den-ink)}.sheet__heading[_ngcontent-%COMP%]{flex:1;min-width:0}.sheet__close[_ngcontent-%COMP%]{flex:none;width:32px;height:32px;font:inherit;font-size:16px;color:inherit;background:transparent;border:2px solid currentColor;cursor:pointer}.sheet__close[_ngcontent-%COMP%]:hover, .sheet__close[_ngcontent-%COMP%]:focus-visible{color:var(--%NS%den-ink);background:var(--%NS%den-bar-fg);outline:none}.sheet__body[_ngcontent-%COMP%]{min-height:0;overflow:hidden}@keyframes _ngcontent-%COMP%_sheet-in{0%{translate:24px 0;opacity:0}}@media(prefers-reduced-motion:reduce){.sheet[_ngcontent-%COMP%]{animation:none}}"] });
};
function DenToast_Conditional_3_Template(rf, ctx) {
  if (rf & 1) {
    let _r1 = \u0275\u0275getCurrentView();
    \u0275\u0275domElementStart(0, "button", 3), \u0275\u0275domListener("click", function() {
      \u0275\u0275restoreView(_r1);
      let ctx_r1 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r1.acted.emit());
    }), \u0275\u0275text(1), \u0275\u0275domElementEnd();
  }
  rf & 2 && (\u0275\u0275advance(), \u0275\u0275textInterpolate(ctx));
}
var DenToast = class _DenToast {
  message = input.required();
  action = input(void 0);
  acted = output();
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenToast)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenToast, selectors: [["den-toast"]], inputs: { message: [1, "message"], action: [1, "action"] }, outputs: { acted: "acted" }, decls: 4, vars: 2, consts: [["role", "status", "aria-live", "polite", 1, "toast"], [1, "toast__message"], ["type", "button", 1, "toast__action"], ["type", "button", 1, "toast__action", 3, "click"]], template: function(rf, ctx) {
    if (rf & 1 && (\u0275\u0275domElementStart(0, "div", 0)(1, "span", 1), \u0275\u0275text(2), \u0275\u0275domElementEnd(), \u0275\u0275conditionalCreate(3, DenToast_Conditional_3_Template, 2, 1, "button", 2), \u0275\u0275domElementEnd()), rf & 2) {
      let tmp_1_0;
      \u0275\u0275advance(2), \u0275\u0275textInterpolate(ctx.message()), \u0275\u0275advance(), \u0275\u0275conditional((tmp_1_0 = ctx.action()) ? 3 : -1, tmp_1_0);
    }
  }, styles: ["[_nghost-%COMP%]{position:fixed;bottom:20px;left:20px;z-index:1100}.toast[_ngcontent-%COMP%]{display:flex;gap:12px;align-items:center;padding:8px 10px 8px 14px;font-size:13px;color:var(--%NS%den-bubble-bg);background:var(--%NS%den-bubble-fg);border:3px solid var(--%NS%den-bubble-fg);box-shadow:4px 4px color-mix(in srgb,var(--%NS%den-bubble-fg) 40%,transparent);animation:_ngcontent-%COMP%_toast-in .15s steps(3)}.toast__action[_ngcontent-%COMP%]{padding:2px 10px;font:inherit;font-weight:700;color:var(--%NS%den-bubble-fg);background:var(--%NS%den-accent);border:0;cursor:pointer}.toast__action[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%den-bubble-bg);outline-offset:2px}@keyframes _ngcontent-%COMP%_toast-in{0%{translate:0 12px;opacity:0}}@media(prefers-reduced-motion:reduce){.toast[_ngcontent-%COMP%]{animation:none}}"] });
};
var BrnToggle = (() => {
  class BrnToggle2 {
    static _uniqueId = 0;
    id = input(`brn-toggle-${++BrnToggle2._uniqueId}`);
    value = input();
    disabled = input(false, { transform: booleanAttribute });
    state = model("off");
    type = input("button");
    ariaLabel = input(null, { alias: "aria-label" });
    _isOn = computed(() => this.state() === "on");
    toggle() {
      this.disabled() || this.state.set(this._isOn() ? "off" : "on");
    }
    static \u0275fac = function(__ngFactoryType__) {
      return new (__ngFactoryType__ || BrnToggle2)();
    };
    static \u0275dir = \u0275\u0275defineDirective({ type: BrnToggle2, selectors: [["button", "brnToggle", ""]], hostVars: 7, hostBindings: function(rf, ctx) {
      rf & 1 && \u0275\u0275listener("click", function() {
        return ctx.toggle();
      }), rf & 2 && (\u0275\u0275domProperty("id", ctx.id())("type", ctx.type()), \u0275\u0275attribute("disabled", ctx.disabled() ? true : null)("data-disabled", ctx.disabled() ? true : null)("data-state", ctx.state())("aria-pressed", ctx._isOn())("aria-label", ctx.ariaLabel() || null));
    }, inputs: { id: [1, "id"], value: [1, "value"], disabled: [1, "disabled"], state: [1, "state"], type: [1, "type"], ariaLabel: [1, "aria-label", "ariaLabel"] }, outputs: { state: "stateChange" } });
  }
  return BrnToggle2;
})();
var _c05 = ["*"], DenToggle = class _DenToggle {
  pressed = model(false);
  disabled = input(false);
  hint = input(void 0);
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenToggle)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenToggle, selectors: [["den-toggle"]], inputs: { pressed: [1, "pressed"], disabled: [1, "disabled"], hint: [1, "hint"] }, outputs: { pressed: "pressedChange" }, ngContentSelectors: _c05, decls: 2, vars: 3, consts: [["brnToggle", "", "type", "button", 1, "toggle", 3, "stateChange", "state", "disabled"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275projectionDef(), \u0275\u0275elementStart(0, "button", 0), \u0275\u0275listener("stateChange", function($event) {
      return ctx.pressed.set($event === "on");
    }), \u0275\u0275projection(1), \u0275\u0275elementEnd()), rf & 2 && (\u0275\u0275property("state", ctx.pressed() ? "on" : "off")("disabled", ctx.disabled()), \u0275\u0275attribute("title", ctx.hint()));
  }, dependencies: [BrnToggle], styles: [".toggle[_ngcontent-%COMP%]{padding:2px 8px;font:inherit;font-size:11px;color:var(--%NS%den-fg);background:transparent;border:2px solid var(--%NS%den-ink);cursor:pointer}.toggle[data-state=on][_ngcontent-%COMP%]{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-ink)}.toggle[_ngcontent-%COMP%]:disabled{cursor:not-allowed;opacity:.5}.toggle[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%den-accent);outline-offset:1px}"] });
};
var DenAgentAvatar = class _DenAgentAvatar {
  agent = input.required();
  skin = input.required();
  action = input(void 0);
  scale = input(3);
  flip = input(false);
  art = computed(() => this.skin().characterArt(this.action() ?? actionFor(this.agent())));
  palette = computed(() => this.skin().characterPalette(this.agent().sessionId));
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenAgentAvatar)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenAgentAvatar, selectors: [["den-agent-avatar"]], inputs: { agent: [1, "agent"], skin: [1, "skin"], action: [1, "action"], scale: [1, "scale"], flip: [1, "flip"] }, decls: 1, vars: 4, consts: [[1, "avatar", 3, "art", "palette", "scale", "flip"]], template: function(rf, ctx) {
    rf & 1 && \u0275\u0275element(0, "den-pixel-sprite", 0), rf & 2 && \u0275\u0275property("art", ctx.art())("palette", ctx.palette())("scale", ctx.scale())("flip", ctx.flip());
  }, dependencies: [DenPixelSprite], styles: ["[_nghost-%COMP%]{display:inline-block;line-height:0}.avatar[_ngcontent-%COMP%]{filter:drop-shadow(0 3px 0 var(--%NS%den-sprite-shadow))}"] });
};
var ALERT_SETTINGS_STORAGE_KEY = "agent-den.alert-settings", CAT_VOICES = [0.9, 0.95, 1, 1.05, 1.1, 1.15], KITTEN_VOICE_BOOST = 1.2;
function load2() {
  try {
    let raw = localStorage.getItem(ALERT_SETTINGS_STORAGE_KEY), parsed = raw ? JSON.parse(raw) : {};
    return typeof parsed == "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}
function currentPermission() {
  return typeof Notification > "u" ? "unsupported" : Notification.permission;
}
var AlertSettings = class _AlertSettings {
  stored = load2();
  soundState = signal(this.stored.sound ?? true);
  permissionState = signal(currentPermission());
  notificationsState = signal((this.stored.notifications ?? false) && this.permissionState() === "granted");
  audioUnlocked = signal(false);
  sound = this.soundState.asReadonly();
  notifications = this.notificationsState.asReadonly();
  permission = this.permissionState.asReadonly();
  soundBlocked = computed(() => this.soundState() && !this.audioUnlocked());
  constructor() {
    let stop = watchAudioUnlocked((unlocked) => this.audioUnlocked.set(unlocked));
    inject2(DestroyRef).onDestroy(stop);
  }
  setSound(on) {
    on && unlockAudio(), this.soundState.set(on), this.save();
  }
  async setNotifications(on) {
    on && this.permissionState() === "default" && this.permissionState.set(await Notification.requestPermission()), this.notificationsState.set(on && this.permissionState() === "granted"), this.save();
  }
  save() {
    try {
      let settings = { sound: this.soundState(), notifications: this.notificationsState() };
      localStorage.setItem(ALERT_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
    }
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _AlertSettings)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _AlertSettings, factory: _AlertSettings.\u0275fac, providedIn: "root" });
};
function startsUserTurn(event) {
  return event.kind === "prompt" && !event.detail?.trimStart().startsWith("<task-notification>");
}
function decideAlert(transition, name, now, turn) {
  let { agent, from: from2, event } = transition;
  if (now - event.timestamp > 3e4 || from2 === agent.activity) return null;
  if (agent.activity === "waiting") {
    let what = [event.toolName, event.detail].filter(Boolean).join(" \xB7 ");
    return { agentId: agent.agentId, sound: "needs-you", title: `${name} needs you`, body: what || "Waiting for you" };
  }
  return agent.activity === "done" && !agent.parentAgentId && from2 !== void 0 && !turn.kittensBusy && !turn.finishedThisTurn ? { agentId: agent.agentId, sound: "finished", title: `${name} finished`, body: agent.title ?? "Turn done" } : null;
}
function voicePitch(agent) {
  let voice = pickByHash(agent.agentId, CAT_VOICES);
  return agent.parentAgentId ? voice * KITTEN_VOICE_BOOST : voice;
}
var BASE_TITLE = "agent-den", AgentAlerts = class _AgentAlerts {
  agents = inject2(AgentStore);
  selection = inject2(AgentSelection);
  settings = inject2(AlertSettings);
  destroyRef = inject2(DestroyRef);
  lastAlertAt = /* @__PURE__ */ new Map();
  finishedThisTurn = /* @__PURE__ */ new Set();
  skin = catsSkin;
  started = false;
  constructor() {
    effect(() => {
      let waiting = this.agents.visible().filter((agent) => agent.activity === "waiting").length;
      document.title = waiting > 0 ? `\u{1F514} ${waiting} \xB7 ${BASE_TITLE}` : BASE_TITLE;
    });
  }
  start() {
    if (this.started) return;
    this.started = true, unlockAudioOnFirstGesture(), Object.values(this.skin.sounds).forEach(preloadSound);
    let unsubscribe = this.agents.onTransition((transition) => this.handle(transition));
    this.destroyRef.onDestroy(unsubscribe);
  }
  preview() {
    unlockAudio().then(() => playSound(this.skin.sounds["needs-you"]));
  }
  handle(transition) {
    let { agent, event } = transition;
    startsUserTurn(event) && this.finishedThisTurn.delete(agent.agentId);
    let now = Date.now(), alert = decideAlert(transition, this.skin.characterName(agent.agentId), now, { kittensBusy: this.agents.visible().some((other) => other.parentAgentId === agent.agentId && isBusy(other)), finishedThisTurn: this.finishedThisTurn.has(agent.agentId) });
    !alert || now - (this.lastAlertAt.get(alert.agentId) ?? 0) < 5e3 || (this.lastAlertAt.set(alert.agentId, now), alert.sound === "finished" && this.finishedThisTurn.add(alert.agentId), this.settings.sound() && playSound(this.skin.sounds[alert.sound], { pitchScale: voicePitch(agent) }), this.settings.notifications() && document.hidden && this.notify(alert));
  }
  notify(alert) {
    let notification = new Notification(alert.title, { body: alert.body, tag: alert.agentId, icon: "favicon-192x192.png", silent: this.settings.sound() && !this.settings.soundBlocked() });
    notification.onclick = () => {
      window.focus(), this.selection.select(alert.agentId), notification.close();
    };
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _AgentAlerts)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _AgentAlerts, factory: _AgentAlerts.\u0275fac, providedIn: "root" });
};
function DenAlertToggles_Conditional_2_Template(rf, ctx) {
  rf & 1 && \u0275\u0275text(0, " \u{1F507} click to unmute ");
}
function DenAlertToggles_Conditional_3_Template(rf, ctx) {
  rf & 1 && \u0275\u0275text(0, " \u{1F50A} sound ");
}
var DenAlertToggles = class _DenAlertToggles {
  settings = inject2(AlertSettings);
  alerts = inject2(AgentAlerts);
  soundHint = computed(() => this.settings.soundBlocked() ? "The browser keeps sound off until you click this page once \u2014 click anywhere" : "Meow when an agent needs you, purr when a session is done");
  notificationsBlocked = computed(() => {
    let permission = this.settings.permission();
    return permission === "denied" || permission === "unsupported";
  });
  notificationsHint = computed(() => {
    switch (this.settings.permission()) {
      case "denied":
        return "Notifications are blocked for this site \u2014 allow them in the browser settings";
      case "unsupported":
        return "This browser has no notifications";
      default:
        return "Notify me while the tab is in the background";
    }
  });
  onSoundChange(on) {
    this.settings.setSound(on), on && this.alerts.preview();
  }
  onNotificationsChange(on) {
    this.settings.setNotifications(on);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenAlertToggles)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenAlertToggles, selectors: [["den-alert-toggles"]], decls: 6, vars: 6, consts: [["role", "group", "aria-label", "Alerts", 1, "alerts"], [3, "pressedChange", "pressed", "hint"], [3, "pressedChange", "pressed", "disabled", "hint"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275elementStart(0, "div", 0)(1, "den-toggle", 1), \u0275\u0275listener("pressedChange", function($event) {
      return ctx.onSoundChange($event);
    }), \u0275\u0275conditionalCreate(2, DenAlertToggles_Conditional_2_Template, 1, 0)(3, DenAlertToggles_Conditional_3_Template, 1, 0), \u0275\u0275elementEnd(), \u0275\u0275elementStart(4, "den-toggle", 2), \u0275\u0275listener("pressedChange", function($event) {
      return ctx.onNotificationsChange($event);
    }), \u0275\u0275text(5, " \u{1F514} notifications "), \u0275\u0275elementEnd()()), rf & 2 && (\u0275\u0275advance(), \u0275\u0275property("pressed", ctx.settings.sound())("hint", ctx.soundHint()), \u0275\u0275advance(), \u0275\u0275conditional(ctx.settings.soundBlocked() ? 2 : 3), \u0275\u0275advance(2), \u0275\u0275property("pressed", ctx.settings.notifications())("disabled", ctx.notificationsBlocked())("hint", ctx.notificationsHint()));
  }, dependencies: [DenToggle], styles: [".alerts[_ngcontent-%COMP%]{display:flex;gap:6px;align-items:center}"] });
};
var DismissAgent = class _DismissAgent {
  socket = inject2(CollectorSocket);
  selection = inject2(AgentSelection);
  last = signal(null);
  undoTimer;
  lastDismissed = this.last.asReadonly();
  constructor() {
    inject2(DestroyRef).onDestroy(() => clearTimeout(this.undoTimer));
  }
  dismiss(agentId, name) {
    this.socket.send({ type: "dismiss", agentId }), this.selection.agentId() === agentId && this.selection.select(null), this.last.set({ agentId, name }), clearTimeout(this.undoTimer), this.undoTimer = setTimeout(() => this.last.set(null), 6e3);
  }
  recall(agentId) {
    this.socket.send({ type: "recall", agentId }), this.last()?.agentId === agentId && this.last.set(null);
  }
  undo() {
    let last3 = this.last();
    last3 && this.recall(last3.agentId);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DismissAgent)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _DismissAgent, factory: _DismissAgent.\u0275fac, providedIn: "root" });
};
var DenDismissButton = class _DenDismissButton {
  agent = input.required();
  name = input.required();
  dismissAgent = inject2(DismissAgent);
  busy = computed(() => isBusy(this.agent()));
  label = computed(() => this.busy() ? "\u{1F648} hide" : "\u{1F3E0} send home");
  hint = computed(() => this.busy() ? "Hide for now \u2014 it comes back as soon as it does something" : "Send home \u2014 it comes back if the session starts working again; the hidden list calls it back anytime");
  dismiss() {
    this.dismissAgent.dismiss(this.agent().agentId, this.name());
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenDismissButton)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenDismissButton, selectors: [["den-dismiss-button"]], inputs: { agent: [1, "agent"], name: [1, "name"] }, decls: 2, vars: 2, consts: [["type", "button", 1, "dismiss", 3, "click"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275domElementStart(0, "button", 0), \u0275\u0275domListener("click", function() {
      return ctx.dismiss();
    }), \u0275\u0275text(1), \u0275\u0275domElementEnd()), rf & 2 && (\u0275\u0275attribute("title", ctx.hint()), \u0275\u0275advance(), \u0275\u0275textInterpolate(ctx.label()));
  }, styles: [".dismiss[_ngcontent-%COMP%]{padding:2px 8px;font:inherit;font-size:11px;color:var(--%NS%den-fg);background:transparent;border:2px solid var(--%NS%den-ink);cursor:pointer}.dismiss[_ngcontent-%COMP%]:hover, .dismiss[_ngcontent-%COMP%]:focus-visible{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-ink);outline:none}"] });
};
function DenDismissUndo_Conditional_0_Template(rf, ctx) {
  if (rf & 1) {
    let _r1 = \u0275\u0275getCurrentView();
    \u0275\u0275elementStart(0, "den-toast", 1), \u0275\u0275listener("acted", function() {
      \u0275\u0275restoreView(_r1);
      let ctx_r1 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r1.dismissAgent.undo());
    }), \u0275\u0275elementEnd();
  }
  if (rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275property("message", ctx_r1.message());
  }
}
var DenDismissUndo = class _DenDismissUndo {
  dismissAgent = inject2(DismissAgent);
  message = computed(() => {
    let last3 = this.dismissAgent.lastDismissed();
    return last3 ? `${last3.name} went home` : "";
  });
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenDismissUndo)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenDismissUndo, selectors: [["den-dismiss-undo"]], decls: 1, vars: 1, consts: [["action", "Undo", 3, "message"], ["action", "Undo", 3, "acted", "message"]], template: function(rf, ctx) {
    rf & 1 && \u0275\u0275conditionalCreate(0, DenDismissUndo_Conditional_0_Template, 1, 1, "den-toast", 0), rf & 2 && \u0275\u0275conditional(ctx.dismissAgent.lastDismissed() ? 0 : -1);
  }, dependencies: [DenToast], encapsulation: 2 });
};
function roomLabel(cwd) {
  return cwd?.split(/[\\/]/).filter(Boolean).at(-1) ?? "somewhere";
}
var _forTrack0 = ($index, $item) => $item.agentId;
function DenHiddenCats_Conditional_0_For_11_Template(rf, ctx) {
  if (rf & 1) {
    let _r3 = \u0275\u0275getCurrentView();
    \u0275\u0275elementStart(0, "li", 7), \u0275\u0275element(1, "den-agent-avatar", 8), \u0275\u0275elementStart(2, "span", 9)(3, "span", 10), \u0275\u0275text(4), \u0275\u0275elementEnd(), \u0275\u0275elementStart(5, "span", 11), \u0275\u0275text(6), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(7, "button", 12), \u0275\u0275listener("click", function() {
      let agent_r4 = \u0275\u0275restoreView(_r3).$implicit, ctx_r1 = \u0275\u0275nextContext(2);
      return \u0275\u0275resetView(ctx_r1.recall(agent_r4));
    }), \u0275\u0275text(8, "call back"), \u0275\u0275elementEnd()();
  }
  if (rf & 2) {
    let agent_r4 = ctx.$implicit, ctx_r1 = \u0275\u0275nextContext(2);
    \u0275\u0275advance(), \u0275\u0275property("agent", agent_r4)("skin", ctx_r1.skin)("scale", 2), \u0275\u0275advance(3), \u0275\u0275textInterpolate(ctx_r1.nameOf(agent_r4)), \u0275\u0275advance(2), \u0275\u0275textInterpolate(ctx_r1.roomOf(agent_r4));
  }
}
function DenHiddenCats_Conditional_0_Template(rf, ctx) {
  if (rf & 1) {
    let _r1 = \u0275\u0275getCurrentView();
    \u0275\u0275elementStart(0, "den-popover", 0)(1, "span", 1), \u0275\u0275text(2), \u0275\u0275elementEnd(), \u0275\u0275elementStart(3, "div", 2)(4, "div", 3)(5, "span", 4), \u0275\u0275text(6, "Sent home"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(7, "button", 5), \u0275\u0275listener("click", function() {
      \u0275\u0275restoreView(_r1);
      let ctx_r1 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r1.recallAll());
    }), \u0275\u0275text(8, "call all back"), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(9, "ul", 6), \u0275\u0275repeaterCreate(10, DenHiddenCats_Conditional_0_For_11_Template, 9, 5, "li", 7, _forTrack0), \u0275\u0275elementEnd()()();
  }
  if (rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(2), \u0275\u0275textInterpolate1("\u{1F648} hidden (", ctx_r1.hidden().length, ")"), \u0275\u0275advance(8), \u0275\u0275repeater(ctx_r1.hidden());
  }
}
var DenHiddenCats = class _DenHiddenCats {
  hidden = inject2(AgentStore).hidden;
  skin = catsSkin;
  dismissAgent = inject2(DismissAgent);
  nameOf(agent) {
    return this.skin.characterName(agent.agentId);
  }
  roomOf(agent) {
    return roomLabel(agent.cwd);
  }
  recall(agent) {
    this.dismissAgent.recall(agent.agentId);
  }
  recallAll() {
    this.hidden().forEach((agent) => this.dismissAgent.recall(agent.agentId));
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenHiddenCats)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenHiddenCats, selectors: [["den-hidden-cats"]], decls: 1, vars: 1, consts: [["label", "Hidden cats"], ["denPopoverTrigger", ""], [1, "hidden"], [1, "hidden__head"], [1, "hidden__title"], ["type", "button", 1, "hidden__all", 3, "click"], [1, "hidden__list"], [1, "hidden__item"], [3, "agent", "skin", "scale"], [1, "hidden__who"], [1, "hidden__name"], [1, "hidden__room"], ["type", "button", 1, "hidden__recall", 3, "click"]], template: function(rf, ctx) {
    rf & 1 && \u0275\u0275conditionalCreate(0, DenHiddenCats_Conditional_0_Template, 12, 1, "den-popover", 0), rf & 2 && \u0275\u0275conditional(ctx.hidden().length ? 0 : -1);
  }, dependencies: [DenAgentAvatar, DenPopover], styles: [".hidden__head[_ngcontent-%COMP%]{display:flex;gap:8px;align-items:baseline;justify-content:space-between;margin-bottom:6px}.hidden__title[_ngcontent-%COMP%]{font-size:12px;font-weight:700}.hidden__list[_ngcontent-%COMP%]{display:grid;gap:6px;margin:0;padding:0;list-style:none}.hidden__item[_ngcontent-%COMP%]{display:flex;gap:8px;align-items:center}.hidden__who[_ngcontent-%COMP%]{display:grid;flex:1;min-width:0}.hidden__name[_ngcontent-%COMP%]{font-size:12px;font-weight:700}.hidden__room[_ngcontent-%COMP%]{overflow:hidden;font-size:10px;text-overflow:ellipsis;white-space:nowrap;opacity:.7}.hidden__all[_ngcontent-%COMP%], .hidden__recall[_ngcontent-%COMP%]{padding:1px 6px;font:inherit;font-size:11px;color:var(--%NS%den-fg);background:transparent;border:2px solid var(--%NS%den-ink);cursor:pointer}[_ngcontent-%COMP%]:is(.hidden__all,.hidden__recall):hover, [_ngcontent-%COMP%]:is(.hidden__all,.hidden__recall):focus-visible{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-accent);border-color:var(--%NS%den-accent);outline:none}"] });
};
var MAX_ITEMS = 1e3, TranscriptStore = class _TranscriptStore {
  socket = inject2(CollectorSocket);
  watched = signal(null);
  itemsState = signal([]);
  statusState = signal("idle");
  agentId = this.watched.asReadonly();
  items = this.itemsState.asReadonly();
  status = this.statusState.asReadonly();
  constructor() {
    let offMessage = this.socket.onMessage((message) => this.apply(message)), offOpen = this.socket.onOpen(() => this.subscribe());
    inject2(DestroyRef).onDestroy(() => {
      offMessage(), offOpen();
    });
  }
  watch(agentId) {
    agentId !== this.watched() && (this.watched.set(agentId), this.itemsState.set([]), this.statusState.set(agentId ? "loading" : "idle"), this.subscribe());
  }
  subscribe() {
    let agentId = this.watched();
    this.socket.send(agentId ? { type: "watch-transcript", agentId } : { type: "unwatch-transcript" });
  }
  apply(message) {
    if (message.type === "transcript-missing" && message.agentId === this.watched()) {
      this.statusState.set("missing");
      return;
    }
    message.type !== "transcript" || message.agentId !== this.watched() || (this.itemsState.update((items) => (message.reset ? message.items : [...items, ...message.items]).slice(-MAX_ITEMS)), this.statusState.set("ready"));
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _TranscriptStore)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _TranscriptStore, factory: _TranscriptStore.\u0275fac, providedIn: "root" });
};
function matches(entry, query) {
  return (entry.kind === "tool" ? `${entry.name} ${entry.summary ?? ""} ${entry.input} ${entry.result?.text ?? ""}` : entry.text).toLowerCase().includes(query);
}
function filterFeed(entries, filter2) {
  let query = filter2.query.trim().toLowerCase();
  return entries.filter((entry) => (filter2.showTools || entry.kind !== "tool") && (filter2.showThinking || entry.kind !== "thinking") && (!query || matches(entry, query)));
}
var _c06 = ["list"], _forTrack02 = ($index, $item) => $item.id;
function DenTranscriptFeed_For_11_Conditional_1_Conditional_6_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "span", 12), \u0275\u0275text(1, "\u2026"), \u0275\u0275elementEnd());
}
function DenTranscriptFeed_For_11_Conditional_1_Conditional_7_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "span", 13), \u0275\u0275text(1, "\u2716"), \u0275\u0275elementEnd());
}
function DenTranscriptFeed_For_11_Conditional_1_Conditional_10_Conditional_2_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "p", 16), \u0275\u0275text(1, "output clipped"), \u0275\u0275elementEnd());
}
function DenTranscriptFeed_For_11_Conditional_1_Conditional_10_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "pre", 15), \u0275\u0275text(1), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(2, DenTranscriptFeed_For_11_Conditional_1_Conditional_10_Conditional_2_Template, 2, 0, "p", 16)), rf & 2) {
    let result_r3 = ctx;
    \u0275\u0275classProp("entry__result--error", result_r3.isError), \u0275\u0275advance(), \u0275\u0275textInterpolate(result_r3.text), \u0275\u0275advance(), \u0275\u0275conditional(result_r3.clipped ? 2 : -1);
  }
}
function DenTranscriptFeed_For_11_Conditional_1_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "details", 7)(1, "summary")(2, "span", 10), \u0275\u0275text(3), \u0275\u0275elementEnd(), \u0275\u0275elementStart(4, "span", 11), \u0275\u0275text(5), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(6, DenTranscriptFeed_For_11_Conditional_1_Conditional_6_Template, 2, 0, "span", 12)(7, DenTranscriptFeed_For_11_Conditional_1_Conditional_7_Template, 2, 0, "span", 13), \u0275\u0275elementEnd(), \u0275\u0275elementStart(8, "pre", 14), \u0275\u0275text(9), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(10, DenTranscriptFeed_For_11_Conditional_1_Conditional_10_Template, 3, 4), \u0275\u0275elementEnd()), rf & 2) {
    let tmp_16_0, entry_r4 = \u0275\u0275nextContext().$implicit;
    \u0275\u0275advance(3), \u0275\u0275textInterpolate(entry_r4.name), \u0275\u0275advance(2), \u0275\u0275textInterpolate(entry_r4.summary), \u0275\u0275advance(), \u0275\u0275conditional(entry_r4.result ? entry_r4.result.isError ? 7 : -1 : 6), \u0275\u0275advance(3), \u0275\u0275textInterpolate(entry_r4.input), \u0275\u0275advance(), \u0275\u0275conditional((tmp_16_0 = entry_r4.result) ? 10 : -1, tmp_16_0);
  }
}
function DenTranscriptFeed_For_11_Conditional_2_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "p", 8), \u0275\u0275text(1), \u0275\u0275elementEnd()), rf & 2) {
    let entry_r4 = \u0275\u0275nextContext().$implicit;
    \u0275\u0275advance(), \u0275\u0275textInterpolate(entry_r4.text);
  }
}
function DenTranscriptFeed_For_11_Conditional_3_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "time", 9), \u0275\u0275text(1), \u0275\u0275pipe(2, "date"), \u0275\u0275elementEnd()), rf & 2) {
    let entry_r4 = \u0275\u0275nextContext().$implicit;
    \u0275\u0275attribute("datetime", entry_r4.time), \u0275\u0275advance(), \u0275\u0275textInterpolate(\u0275\u0275pipeBind2(2, 2, entry_r4.time, "HH:mm:ss"));
  }
}
function DenTranscriptFeed_For_11_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "li"), \u0275\u0275conditionalCreate(1, DenTranscriptFeed_For_11_Conditional_1_Template, 11, 5, "details", 7)(2, DenTranscriptFeed_For_11_Conditional_2_Template, 2, 1, "p", 8), \u0275\u0275conditionalCreate(3, DenTranscriptFeed_For_11_Conditional_3_Template, 3, 5, "time", 9), \u0275\u0275elementEnd()), rf & 2) {
    let entry_r4 = ctx.$implicit;
    \u0275\u0275classMap("entry entry--" + entry_r4.kind), \u0275\u0275advance(), \u0275\u0275conditional(entry_r4.kind === "tool" ? 1 : 2), \u0275\u0275advance(2), \u0275\u0275conditional(entry_r4.time ? 3 : -1);
  }
}
function DenTranscriptFeed_ForEmpty_12_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "li", 6), \u0275\u0275text(1), \u0275\u0275elementEnd()), rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(), \u0275\u0275textInterpolate(ctx_r1.emptyText());
  }
}
var DenTranscriptFeed = class _DenTranscriptFeed {
  entries = input.required();
  status = input.required();
  query = signal("");
  showTools = signal(true);
  showThinking = signal(false);
  follow = signal(true);
  list = viewChild.required("list");
  visible = computed(() => filterFeed(this.entries(), { query: this.query(), showTools: this.showTools(), showThinking: this.showThinking() }));
  emptyText = computed(() => {
    switch (this.status()) {
      case "loading":
        return "Sniffing the transcript\u2026";
      case "missing":
        return "No transcript for this agent (yet).";
      default:
        return this.query() ? "Nothing matches." : "Quiet so far.";
    }
  });
  constructor() {
    afterRenderEffect({ write: () => {
      if (this.visible(), this.follow()) {
        let element = this.list().nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    } });
  }
  onScroll() {
    let element = this.list().nativeElement, atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
    atBottom !== this.follow() && this.follow.set(atBottom);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenTranscriptFeed)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenTranscriptFeed, selectors: [["den-transcript-feed"]], viewQuery: function(rf, ctx) {
    rf & 1 && \u0275\u0275viewQuerySignal(ctx.list, _c06, 5), rf & 2 && \u0275\u0275queryAdvance();
  }, inputs: { entries: [1, "entries"], status: [1, "status"] }, decls: 13, vars: 5, consts: [["list", ""], [1, "feed__toolbar"], ["label", "Search the transcript", "placeholder", "search\u2026", 1, "feed__search", 3, "valueChange", "value"], [3, "pressedChange", "pressed"], [1, "feed__list", 3, "scroll"], [3, "class"], [1, "feed__empty"], [1, "entry__tool"], [1, "entry__text"], [1, "entry__time"], [1, "entry__tool-name"], [1, "entry__tool-summary"], ["aria-label", "running", 1, "entry__pending"], ["aria-label", "failed", 1, "entry__error-mark"], [1, "entry__code"], [1, "entry__code", "entry__result"], [1, "entry__clipped"]], template: function(rf, ctx) {
    if (rf & 1) {
      let _r1 = \u0275\u0275getCurrentView();
      \u0275\u0275elementStart(0, "div", 1)(1, "den-search-field", 2), \u0275\u0275twoWayListener("valueChange", function($event) {
        return \u0275\u0275restoreView(_r1), \u0275\u0275twoWayBindingSet(ctx.query, $event) || (ctx.query = $event), \u0275\u0275resetView($event);
      }), \u0275\u0275elementEnd(), \u0275\u0275elementStart(2, "den-toggle", 3), \u0275\u0275twoWayListener("pressedChange", function($event) {
        return \u0275\u0275restoreView(_r1), \u0275\u0275twoWayBindingSet(ctx.showTools, $event) || (ctx.showTools = $event), \u0275\u0275resetView($event);
      }), \u0275\u0275text(3, "tools"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(4, "den-toggle", 3), \u0275\u0275twoWayListener("pressedChange", function($event) {
        return \u0275\u0275restoreView(_r1), \u0275\u0275twoWayBindingSet(ctx.showThinking, $event) || (ctx.showThinking = $event), \u0275\u0275resetView($event);
      }), \u0275\u0275text(5, "thinking"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(6, "den-toggle", 3), \u0275\u0275twoWayListener("pressedChange", function($event) {
        return \u0275\u0275restoreView(_r1), \u0275\u0275twoWayBindingSet(ctx.follow, $event) || (ctx.follow = $event), \u0275\u0275resetView($event);
      }), \u0275\u0275text(7, "follow"), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(8, "ol", 4, 0), \u0275\u0275listener("scroll", function() {
        return ctx.onScroll();
      }), \u0275\u0275repeaterCreate(10, DenTranscriptFeed_For_11_Template, 4, 4, "li", 5, _forTrack02, false, DenTranscriptFeed_ForEmpty_12_Template, 2, 1, "li", 6), \u0275\u0275elementEnd();
    }
    rf & 2 && (\u0275\u0275advance(), \u0275\u0275twoWayProperty("value", ctx.query), \u0275\u0275advance(), \u0275\u0275twoWayProperty("pressed", ctx.showTools), \u0275\u0275advance(2), \u0275\u0275twoWayProperty("pressed", ctx.showThinking), \u0275\u0275advance(2), \u0275\u0275twoWayProperty("pressed", ctx.follow), \u0275\u0275advance(4), \u0275\u0275repeater(ctx.visible()));
  }, dependencies: [DenSearchField, DenToggle, DatePipe], styles: ['[_nghost-%COMP%]{display:grid;grid-template-rows:auto 1fr;min-height:0}.feed__toolbar[_ngcontent-%COMP%]{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 12px;border-bottom:2px solid var(--%NS%den-ink)}.feed__search[_ngcontent-%COMP%]{flex:1 1 140px}.feed__list[_ngcontent-%COMP%]{min-height:0;margin:0;padding:8px 12px 24px;overflow-y:auto;list-style:none;font-size:12px;overscroll-behavior:contain}.feed__empty[_ngcontent-%COMP%]{padding:24px 0;text-align:center;opacity:.7}.entry[_ngcontent-%COMP%]{position:relative;margin-block:6px;padding:6px 8px 14px;border-left:4px solid transparent}.entry--prompt[_ngcontent-%COMP%]{background:color-mix(in srgb,var(--%NS%den-accent) 14%,transparent);border-left-color:var(--%NS%den-accent)}.entry--reply[_ngcontent-%COMP%]{background:color-mix(in srgb,var(--%NS%den-fg) 6%,transparent);border-left-color:var(--%NS%den-fg)}.entry--thinking[_ngcontent-%COMP%]{font-style:italic;opacity:.7;border-left-color:color-mix(in srgb,var(--%NS%den-fg) 30%,transparent)}.entry--note[_ngcontent-%COMP%]{font-size:11px;opacity:.6;border-left-style:dashed;border-left-color:color-mix(in srgb,var(--%NS%den-fg) 40%,transparent)}.entry--tool[_ngcontent-%COMP%]{padding-block:2px 12px}.entry__text[_ngcontent-%COMP%]{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.entry--note[_ngcontent-%COMP%]   .entry__text[_ngcontent-%COMP%]{display:-webkit-box;overflow:hidden;-webkit-line-clamp:3;-webkit-box-orient:vertical}.entry__tool[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]{display:flex;gap:6px;align-items:baseline;cursor:pointer;list-style:none}.entry__tool[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]:before{content:"\\25b8"}details[open][_ngcontent-%COMP%] > [_ngcontent-%COMP%]:is(.entry__tool summary):before{content:"\\25be"}.entry__tool-name[_ngcontent-%COMP%]{padding:0 4px;font-weight:700;color:var(--%NS%den-bubble-bg);background:var(--%NS%den-bubble-fg)}.entry__tool-summary[_ngcontent-%COMP%]{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.8}.entry__pending[_ngcontent-%COMP%]{animation:_ngcontent-%COMP%_pending-blink 1s steps(2) infinite}.entry__error-mark[_ngcontent-%COMP%], .entry__result--error[_ngcontent-%COMP%]{color:var(--%NS%den-danger)}.entry__code[_ngcontent-%COMP%]{max-height:280px;margin:6px 0 0;padding:6px 8px;overflow:auto;font-size:11px;white-space:pre-wrap;overflow-wrap:anywhere;background:color-mix(in srgb,var(--%NS%den-ink) 10%,transparent);border:1px solid color-mix(in srgb,var(--%NS%den-ink) 30%,transparent)}.entry__clipped[_ngcontent-%COMP%]{margin:2px 0 0;font-size:10px;opacity:.6}.entry__time[_ngcontent-%COMP%]{position:absolute;right:6px;bottom:1px;font-size:9px;opacity:.5}@keyframes _ngcontent-%COMP%_pending-blink{50%{opacity:.2}}'] });
};
function activityLabel(agent) {
  switch (agent.activity) {
    case "tool":
      return `using ${agent.toolName ?? "a tool"}`;
    case "thinking":
      return "thinking";
    case "waiting":
      return "waiting for you";
    case "done":
      return agent.parentAgentId ? "finished" : "done, napping";
    case "error":
      return "tool failed";
    case "interrupted":
      return "interrupted (Esc)";
    case "gone":
      return "left the den";
    default:
      return "idle";
  }
}
function formatDuration(ms) {
  let seconds = Math.max(0, Math.floor(ms / 1e3)), hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}
var toolCategoryLabels = { read: "\u{1F4D6} read", edit: "\u270F\uFE0F edit", shell: "\u{1F4A5} shell", web: "\u{1F310} web", delegate: "\u{1F4E6} kittens", other: "\u2026 other" };
var isHarnessText = (text) => text.trimStart().startsWith("<");
function buildFeed(items) {
  let feed = [], tools = /* @__PURE__ */ new Map();
  for (let item of items) item.blocks.forEach((block, index) => {
    let id = `${item.id}:${index}`, time = item.timestamp;
    switch (block.kind) {
      case "text":
        item.role === "assistant" ? feed.push({ kind: "reply", id, time, text: block.text }) : feed.push({ kind: isHarnessText(block.text) ? "note" : "prompt", id, time, text: block.text });
        break;
      case "thinking":
        feed.push({ kind: "thinking", id, time, text: block.text });
        break;
      case "tool-use": {
        let entry = { kind: "tool", id, time, name: block.name, summary: block.summary, input: block.input };
        tools.set(block.id, entry), feed.push(entry);
        break;
      }
      case "tool-result": {
        let tool = tools.get(block.toolUseId);
        tool && (tool.result = { text: block.text, isError: block.isError, clipped: block.clipped });
        break;
      }
    }
  });
  return feed;
}
var _forTrack03 = ($index, $item) => $item.label;
function DenAgentPanel_Conditional_1_Conditional_5_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "span", 6), \u0275\u0275text(1, "kitten"), \u0275\u0275elementEnd());
}
function DenAgentPanel_Conditional_1_Conditional_6_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "p", 7), \u0275\u0275text(1), \u0275\u0275elementEnd()), rf & 2) {
    let agent_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(), \u0275\u0275textInterpolate(agent_r1.title);
  }
}
function DenAgentPanel_Conditional_1_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "div", 1), \u0275\u0275element(1, "den-agent-avatar", 3), \u0275\u0275elementStart(2, "div", 4)(3, "h2", 5), \u0275\u0275text(4), \u0275\u0275conditionalCreate(5, DenAgentPanel_Conditional_1_Conditional_5_Template, 2, 0, "span", 6), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(6, DenAgentPanel_Conditional_1_Conditional_6_Template, 2, 1, "p", 7), \u0275\u0275elementStart(7, "p", 8), \u0275\u0275text(8), \u0275\u0275elementEnd()()()), rf & 2) {
    let agent_r1 = ctx, ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(), \u0275\u0275property("agent", agent_r1)("skin", ctx_r1.skin)("scale", 3), \u0275\u0275advance(3), \u0275\u0275textInterpolate1(" ", ctx_r1.name(), " "), \u0275\u0275advance(), \u0275\u0275conditional(agent_r1.parentAgentId ? 5 : -1), \u0275\u0275advance(), \u0275\u0275conditional(agent_r1.title ? 6 : -1), \u0275\u0275advance(), \u0275\u0275classProp("who__status--alert", agent_r1.activity === "waiting" || agent_r1.activity === "error" || ctx_r1.stale()), \u0275\u0275advance(), \u0275\u0275textInterpolate1(" ", ctx_r1.status(), " ");
  }
}
function DenAgentPanel_Conditional_2_Conditional_20_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "div", 12)(1, "dt"), \u0275\u0275text(2, "now"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(3, "dd", 13), \u0275\u0275text(4), \u0275\u0275elementEnd()()), rf & 2) {
    let agent_r3 = \u0275\u0275nextContext();
    \u0275\u0275advance(3), \u0275\u0275attribute("title", agent_r3.detail), \u0275\u0275advance(), \u0275\u0275textInterpolate(agent_r3.detail);
  }
}
function DenAgentPanel_Conditional_2_Conditional_21_For_2_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "li", 16), \u0275\u0275text(1), \u0275\u0275elementStart(2, "b"), \u0275\u0275text(3), \u0275\u0275elementEnd()()), rf & 2) {
    let item_r4 = ctx.$implicit;
    \u0275\u0275advance(), \u0275\u0275textInterpolate1(" ", item_r4.label, " "), \u0275\u0275advance(2), \u0275\u0275textInterpolate(item_r4.count);
  }
}
function DenAgentPanel_Conditional_2_Conditional_21_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "ul", 14), \u0275\u0275repeaterCreate(1, DenAgentPanel_Conditional_2_Conditional_21_For_2_Template, 4, 2, "li", 16, _forTrack03), \u0275\u0275elementEnd()), rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext(2);
    \u0275\u0275advance(), \u0275\u0275repeater(ctx_r1.toolCounts());
  }
}
function DenAgentPanel_Conditional_2_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "div", 2)(1, "div", 9), \u0275\u0275element(2, "den-dismiss-button", 10), \u0275\u0275elementEnd(), \u0275\u0275elementStart(3, "dl", 11)(4, "div", 12)(5, "dt"), \u0275\u0275text(6, "room"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(7, "dd", 13), \u0275\u0275text(8), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(9, "div", 12)(10, "dt"), \u0275\u0275text(11, "awake"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(12, "dd"), \u0275\u0275text(13), \u0275\u0275pipe(14, "date"), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(15, "div", 12)(16, "dt"), \u0275\u0275text(17, "via"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(18, "dd"), \u0275\u0275text(19), \u0275\u0275elementEnd()(), \u0275\u0275conditionalCreate(20, DenAgentPanel_Conditional_2_Conditional_20_Template, 5, 2, "div", 12), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(21, DenAgentPanel_Conditional_2_Conditional_21_Template, 3, 0, "ul", 14), \u0275\u0275element(22, "den-transcript-feed", 15), \u0275\u0275elementEnd()), rf & 2) {
    let agent_r3 = ctx, ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(2), \u0275\u0275property("agent", agent_r3)("name", ctx_r1.name()), \u0275\u0275advance(5), \u0275\u0275attribute("title", agent_r3.cwd), \u0275\u0275advance(), \u0275\u0275textInterpolate(agent_r3.cwd ?? "somewhere"), \u0275\u0275advance(5), \u0275\u0275textInterpolate2("", ctx_r1.duration(), " \xB7 since ", \u0275\u0275pipeBind2(14, 11, agent_r3.startedAt, "HH:mm")), \u0275\u0275advance(6), \u0275\u0275textInterpolate(agent_r3.source), \u0275\u0275advance(), \u0275\u0275conditional(agent_r3.detail ? 20 : -1), \u0275\u0275advance(), \u0275\u0275conditional(ctx_r1.toolCounts().length ? 21 : -1), \u0275\u0275advance(), \u0275\u0275property("entries", ctx_r1.feed())("status", ctx_r1.transcriptStatus());
  }
}
var DenAgentPanel = class _DenAgentPanel {
  agentId = input(null);
  closed = output();
  agents = inject2(AgentStore);
  transcripts = inject2(TranscriptStore);
  now = injectNow(1e3);
  skin = catsSkin;
  agent = computed(() => {
    let id = this.agentId();
    return id ? this.agents.byId(id) : void 0;
  });
  isOpen = computed(() => this.agent() !== void 0);
  name = computed(() => {
    let agent = this.agent();
    return agent ? this.skin.characterName(agent.agentId) : "";
  });
  stale = computed(() => {
    let agent = this.agent();
    return agent !== void 0 && isStale(agent, this.now());
  });
  status = computed(() => {
    let agent = this.agent();
    if (!agent) return "";
    let label = activityLabel(agent);
    return this.stale() ? `${label} \xB7 no news for ${formatDuration(this.now() - agent.updatedAt)}` : label;
  });
  duration = computed(() => {
    let agent = this.agent();
    return agent ? formatDuration(this.now() - agent.startedAt) : "";
  });
  toolCounts = computed(() => Object.entries(this.agent()?.toolCounts ?? {}).map(([category, count]) => ({ label: toolCategoryLabels[category], count })));
  feed = computed(() => buildFeed(this.transcripts.items()));
  transcriptStatus = this.transcripts.status;
  constructor() {
    effect(() => this.transcripts.watch(this.isOpen() ? this.agentId() : null));
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenAgentPanel)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenAgentPanel, selectors: [["den-agent-panel"]], inputs: { agentId: [1, "agentId"] }, outputs: { closed: "closed" }, decls: 3, vars: 3, consts: [["label", "Agent details", 3, "closed", "open"], ["denSheetHeader", "", 1, "who"], [1, "details"], [1, "who__sprite", 3, "agent", "skin", "scale"], [1, "who__text"], [1, "who__name"], [1, "who__badge"], [1, "who__title"], [1, "who__status"], [1, "actions"], [3, "agent", "name"], [1, "facts"], [1, "facts__row"], [1, "facts__path"], ["aria-label", "Tool calls", 1, "counts"], [1, "details__feed", 3, "entries", "status"], [1, "counts__chip"]], template: function(rf, ctx) {
    if (rf & 1 && (\u0275\u0275elementStart(0, "den-sheet", 0), \u0275\u0275listener("closed", function() {
      return ctx.closed.emit();
    }), \u0275\u0275conditionalCreate(1, DenAgentPanel_Conditional_1_Template, 9, 9, "div", 1), \u0275\u0275conditionalCreate(2, DenAgentPanel_Conditional_2_Template, 23, 14, "div", 2), \u0275\u0275elementEnd()), rf & 2) {
      let tmp_1_0, tmp_2_0;
      \u0275\u0275property("open", ctx.isOpen()), \u0275\u0275advance(), \u0275\u0275conditional((tmp_1_0 = ctx.agent()) ? 1 : -1, tmp_1_0), \u0275\u0275advance(), \u0275\u0275conditional((tmp_2_0 = ctx.agent()) ? 2 : -1, tmp_2_0);
    }
  }, dependencies: [DenAgentAvatar, DenDismissButton, DenSheet, DenTranscriptFeed, DatePipe], styles: [".who[_ngcontent-%COMP%]{display:flex;gap:12px;align-items:center}.who__text[_ngcontent-%COMP%]{min-width:0}.who__name[_ngcontent-%COMP%]{display:flex;gap:8px;align-items:center;margin:0;font-size:18px;letter-spacing:.04em}.who__badge[_ngcontent-%COMP%]{padding:0 4px;font-size:10px;font-weight:400;border:1px solid currentColor}.who__title[_ngcontent-%COMP%]{margin:2px 0 0;overflow:hidden;font-size:12px;text-overflow:ellipsis;white-space:nowrap;opacity:.8}.who__status[_ngcontent-%COMP%]{margin:4px 0 0;font-size:12px;font-weight:700}.who__status.who__status--alert[_ngcontent-%COMP%]{color:var(--%NS%den-accent)}.details[_ngcontent-%COMP%]{display:grid;grid-template-rows:auto auto auto 1fr;height:100%;min-height:0}.facts[_ngcontent-%COMP%]{display:grid;gap:2px;margin:0;padding:10px 12px 6px;font-size:12px}.facts__row[_ngcontent-%COMP%]{display:grid;grid-template-columns:52px 1fr;gap:8px}.facts__row[_ngcontent-%COMP%]   dt[_ngcontent-%COMP%]{opacity:.6}.facts__row[_ngcontent-%COMP%]   dd[_ngcontent-%COMP%]{margin:0}.facts__path[_ngcontent-%COMP%]{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.counts[_ngcontent-%COMP%]{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:4px 12px 10px;list-style:none}.counts__chip[_ngcontent-%COMP%]{padding:1px 6px;font-size:11px;border:2px solid var(--%NS%den-ink)}.details__feed[_ngcontent-%COMP%]{min-height:0;border-top:2px solid var(--%NS%den-ink)}.actions[_ngcontent-%COMP%]{display:flex;gap:6px;padding:10px 12px 0}"] });
};
var COLLAPSED_ROOMS_STORAGE_KEY = "agent-den.collapsed-rooms";
function DenCat_Conditional_0_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "span", 0), \u0275\u0275text(1), \u0275\u0275elementEnd()), rf & 2 && (\u0275\u0275advance(), \u0275\u0275textInterpolate(ctx));
}
function DenCat_Conditional_5_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "span", 4), \u0275\u0275text(1), \u0275\u0275elementEnd()), rf & 2) {
    let title_r1 = ctx;
    \u0275\u0275attribute("title", title_r1), \u0275\u0275advance(), \u0275\u0275textInterpolate(title_r1);
  }
}
var DenCat = class _DenCat {
  agent = input.required();
  skin = input.required();
  targetX = input.required();
  originX = input.required();
  offset = input(0);
  selected = input(false);
  stale = input(false);
  picked = output();
  arrived = signal(false);
  walking = signal(false);
  facingLeft = signal(false);
  walkMs = 1200;
  isKitten = computed(() => !!this.agent().parentAgentId);
  scale = computed(() => this.isKitten() ? 2 : 3);
  leaving = computed(() => this.agent().activity === "gone");
  action = computed(() => this.walking() ? "idle" : this.stale() ? "stale" : actionFor(this.agent()));
  name = computed(() => this.skin().characterName(this.agent().agentId));
  bubble = computed(() => this.walking() ? void 0 : this.skin().bubble[this.action()]);
  x = computed(() => this.arrived() ? this.targetX() : this.originX());
  left = computed(() => `calc(${this.x()}% + ${this.offset()}px)`);
  caption = computed(() => {
    let agent = this.agent();
    return [agent.toolName, agent.detail].filter(Boolean).join(" \xB7 ") || agent.activity;
  });
  previousX;
  walkTimer;
  constructor() {
    afterNextRender(() => requestAnimationFrame(() => this.arrived.set(true))), effect((onCleanup) => {
      let x = this.x(), previous = this.previousX;
      this.previousX = x, !(previous === void 0 || previous === x) && (this.facingLeft.set(x < previous), this.walking.set(true), clearTimeout(this.walkTimer), this.walkTimer = setTimeout(() => this.walking.set(false), 1200), onCleanup(() => clearTimeout(this.walkTimer)));
    });
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenCat)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenCat, selectors: [["den-cat"]], hostAttrs: ["role", "button", "tabindex", "0", 1, "cat"], hostVars: 18, hostBindings: function(rf, ctx) {
    rf & 1 && \u0275\u0275listener("click", function() {
      return ctx.picked.emit(ctx.agent().agentId);
    })("keydown.enter", function() {
      return ctx.picked.emit(ctx.agent().agentId);
    })("keydown.space", function($event) {
      return $event.preventDefault(), ctx.picked.emit(ctx.agent().agentId);
    }), rf & 2 && (\u0275\u0275attribute("aria-label", ctx.name() + ", " + ctx.caption())("aria-pressed", ctx.selected()), \u0275\u0275styleProp("left", ctx.left())("--%NS%walk-ms", ctx.walkMs), \u0275\u0275classProp("cat--kitten", ctx.isKitten())("cat--walking", ctx.walking())("cat--waiting", ctx.action() === "wait")("cat--selected", ctx.selected())("cat--stale", ctx.stale())("cat--leaving", ctx.leaving()));
  }, inputs: { agent: [1, "agent"], skin: [1, "skin"], targetX: [1, "targetX"], originX: [1, "originX"], offset: [1, "offset"], selected: [1, "selected"], stale: [1, "stale"] }, outputs: { picked: "picked" }, decls: 8, vars: 9, consts: [[1, "cat__bubble"], [1, "cat__sprite", 3, "agent", "skin", "action", "scale", "flip"], [1, "cat__labels"], [1, "cat__name"], [1, "cat__title"], [1, "cat__caption"]], template: function(rf, ctx) {
    if (rf & 1 && (\u0275\u0275conditionalCreate(0, DenCat_Conditional_0_Template, 2, 1, "span", 0), \u0275\u0275element(1, "den-agent-avatar", 1), \u0275\u0275elementStart(2, "span", 2)(3, "span", 3), \u0275\u0275text(4), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(5, DenCat_Conditional_5_Template, 2, 2, "span", 4), \u0275\u0275elementStart(6, "span", 5), \u0275\u0275text(7), \u0275\u0275elementEnd()()), rf & 2) {
      let tmp_0_0, tmp_7_0;
      \u0275\u0275conditional((tmp_0_0 = ctx.bubble()) ? 0 : -1, tmp_0_0), \u0275\u0275advance(), \u0275\u0275property("agent", ctx.agent())("skin", ctx.skin())("action", ctx.action())("scale", ctx.scale())("flip", ctx.facingLeft()), \u0275\u0275advance(3), \u0275\u0275textInterpolate(ctx.name()), \u0275\u0275advance(), \u0275\u0275conditional((tmp_7_0 = ctx.agent().title) ? 5 : -1, tmp_7_0), \u0275\u0275advance(2), \u0275\u0275textInterpolate(ctx.caption());
    }
  }, dependencies: [DenAgentAvatar], styles: ["[_nghost-%COMP%]{position:absolute;bottom:var(--%NS%den-cat-floor, 38px);z-index:2;display:grid;justify-items:center;translate:-50% 0;transition:left var(--%NS%walk-ms) linear}.cat--kitten[_nghost-%COMP%]{bottom:var(--%NS%den-kitten-floor, 30px);z-index:3}[_nghost-%COMP%]{cursor:pointer;outline:none}[_nghost-%COMP%]:focus-visible   .cat__sprite[_ngcontent-%COMP%], .cat--selected[_nghost-%COMP%]   .cat__sprite[_ngcontent-%COMP%]{filter:drop-shadow(0 0 0 var(--%NS%den-accent)) drop-shadow(2px 0 0 var(--%NS%den-accent)) drop-shadow(-2px 0 0 var(--%NS%den-accent)) drop-shadow(0 -2px 0 var(--%NS%den-accent))}.cat--stale[_nghost-%COMP%]   .cat__sprite[_ngcontent-%COMP%]{filter:grayscale(1) sepia(.35) brightness(.9);opacity:.75}.cat--stale[_nghost-%COMP%]:after{content:;position:absolute;inset:0 -6px 18px;pointer-events:none;background:radial-gradient(circle,var(--%NS%den-dust) 1.5px,transparent 2px) 0 0 / 11px 9px,radial-gradient(circle,var(--%NS%den-dust) 1px,transparent 1.5px) 5px 4px / 13px 11px;animation:_ngcontent-%COMP%_dust-drift 3s steps(6) infinite}.cat--leaving[_nghost-%COMP%]{pointer-events:none;animation:_ngcontent-%COMP%_cat-leave .4s steps(3) var(--%NS%walk-ms) forwards}.cat--selected[_nghost-%COMP%]   .cat__name[_ngcontent-%COMP%]{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-accent)}.cat--walking[_nghost-%COMP%]   .cat__sprite[_ngcontent-%COMP%]{animation:_ngcontent-%COMP%_cat-hop .3s steps(2) infinite}.cat--waiting[_nghost-%COMP%]   .cat__sprite[_ngcontent-%COMP%]{animation:_ngcontent-%COMP%_cat-shake .5s steps(2) infinite}.cat__labels[_ngcontent-%COMP%]{position:absolute;top:calc(100% + 2px);display:grid;justify-items:center;pointer-events:none}.cat__name[_ngcontent-%COMP%]{padding:0 4px;font-size:11px;font-weight:700;letter-spacing:.04em;background:color-mix(in srgb,var(--%NS%den-bg) 80%,transparent)}.cat--kitten[_nghost-%COMP%]   .cat__name[_ngcontent-%COMP%]{font-size:9px;font-weight:400}.cat__title[_ngcontent-%COMP%]{max-width:150px;padding:0 4px;overflow:hidden;font-size:10px;white-space:nowrap;text-overflow:ellipsis;opacity:.75}.cat--kitten[_nghost-%COMP%]   .cat__title[_ngcontent-%COMP%]{max-width:90px;font-size:9px}.cat__bubble[_ngcontent-%COMP%]{position:absolute;bottom:calc(100% - 6px);padding:2px 6px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--%NS%den-bubble-fg);background:var(--%NS%den-bubble-bg);border:2px solid var(--%NS%den-bubble-fg);box-shadow:2px 2px 0 var(--%NS%den-bubble-fg);animation:_ngcontent-%COMP%_bubble-bob 1.2s steps(2) infinite}.cat--waiting[_nghost-%COMP%]   .cat__bubble[_ngcontent-%COMP%]{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-accent)}.cat__caption[_ngcontent-%COMP%]{display:none;max-width:260px;margin-top:2px;padding:2px 6px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--%NS%den-bubble-bg);background:var(--%NS%den-bubble-fg)}[_nghost-%COMP%]:hover   .cat__caption[_ngcontent-%COMP%]{display:block}@keyframes _ngcontent-%COMP%_dust-drift{50%{translate:2px -3px}}@keyframes _ngcontent-%COMP%_cat-leave{to{opacity:0}}@keyframes _ngcontent-%COMP%_cat-hop{50%{translate:0 -4px}}@keyframes _ngcontent-%COMP%_cat-shake{50%{translate:2px 0}}@keyframes _ngcontent-%COMP%_bubble-bob{50%{translate:0 -2px}}@media(prefers-reduced-motion:reduce){[_nghost-%COMP%]{transition-duration:0s}.cat__sprite[_ngcontent-%COMP%], .cat__bubble[_ngcontent-%COMP%]{animation:none!important}}"] });
};
function shortToolName(toolName) {
  return toolName.startsWith("mcp__") ? toolName.split("__").at(-1) ?? toolName : toolName;
}
function rosterStatus(agent, stale) {
  if (stale) return "no news";
  switch (agent.activity) {
    case "tool":
      return agent.toolName ? shortToolName(agent.toolName) : "tool";
    case "thinking":
      return "thinking";
    case "waiting":
      return "waiting";
    case "error":
      return "failed";
    case "done":
      return agent.parentAgentId ? "finished" : "napping";
    case "interrupted":
      return "stopped";
    case "gone":
      return "leaving";
    default:
      return "idle";
  }
}
function buildRoster(agents, staleIds) {
  let toEntry = (agent) => ({ agent, isKitten: !!agent.parentAgentId, status: rosterStatus(agent, staleIds.has(agent.agentId)), alert: agent.activity === "waiting" || agent.activity === "error" }), cats = agents.filter((agent) => !agent.parentAgentId), catIds = new Set(cats.map((cat2) => cat2.agentId)), kittensOf = (catId) => agents.filter((agent) => agent.parentAgentId === catId), orphans = agents.filter((agent) => agent.parentAgentId && !catIds.has(agent.parentAgentId));
  return [...cats.flatMap((cat2) => [cat2, ...kittensOf(cat2.agentId)]), ...orphans].map(toEntry);
}
var _c07 = ["chip"], _forTrack04 = ($index, $item) => $item.agent.agentId;
function DenRoster_For_2_Template(rf, ctx) {
  if (rf & 1) {
    let _r1 = \u0275\u0275getCurrentView();
    \u0275\u0275elementStart(0, "button", 3, 0), \u0275\u0275listener("click", function() {
      let entry_r2 = \u0275\u0275restoreView(_r1).$implicit, ctx_r2 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r2.picked.emit(entry_r2.agent.agentId));
    }), \u0275\u0275element(2, "den-agent-avatar", 4), \u0275\u0275elementStart(3, "span", 5), \u0275\u0275text(4), \u0275\u0275elementEnd(), \u0275\u0275elementStart(5, "span", 6), \u0275\u0275text(6), \u0275\u0275elementEnd()();
  }
  if (rf & 2) {
    let entry_r2 = ctx.$implicit, ctx_r2 = \u0275\u0275nextContext();
    \u0275\u0275classProp("chip--kitten", entry_r2.isKitten)("chip--alert", entry_r2.alert)("chip--selected", entry_r2.agent.agentId === ctx_r2.selectedAgentId()), \u0275\u0275attribute("data-agent-id", entry_r2.agent.agentId)("aria-pressed", entry_r2.agent.agentId === ctx_r2.selectedAgentId())("title", entry_r2.agent.title ?? ctx_r2.nameOf(entry_r2.agent)), \u0275\u0275advance(2), \u0275\u0275property("agent", entry_r2.agent)("skin", ctx_r2.skin())("scale", 1), \u0275\u0275advance(2), \u0275\u0275textInterpolate(ctx_r2.nameOf(entry_r2.agent)), \u0275\u0275advance(2), \u0275\u0275textInterpolate(entry_r2.status);
  }
}
var DenRoster = class _DenRoster {
  roomName = input.required();
  agents = input.required();
  skin = input.required();
  selectedAgentId = input(null);
  staleAgentIds = input(/* @__PURE__ */ new Set());
  picked = output();
  entries = computed(() => buildRoster(this.agents(), this.staleAgentIds()));
  label = computed(() => `Cats in ${this.roomName()}`);
  strip = viewChild.required(DenScrollStrip);
  chips = viewChildren("chip");
  constructor() {
    effect(() => {
      let selected = this.selectedAgentId(), chip = this.chips().find((ref) => ref.nativeElement.dataset.agentId === selected);
      chip && this.strip().reveal(chip.nativeElement);
    });
  }
  nameOf(agent) {
    return this.skin().characterName(agent.agentId);
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenRoster)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenRoster, selectors: [["den-roster"]], viewQuery: function(rf, ctx) {
    rf & 1 && \u0275\u0275viewQuerySignal(ctx.strip, DenScrollStrip, 5)(ctx.chips, _c07, 5), rf & 2 && \u0275\u0275queryAdvance(2);
  }, inputs: { roomName: [1, "roomName"], agents: [1, "agents"], skin: [1, "skin"], selectedAgentId: [1, "selectedAgentId"], staleAgentIds: [1, "staleAgentIds"] }, outputs: { picked: "picked" }, decls: 3, vars: 1, consts: [["chip", ""], [3, "label"], ["type", "button", 1, "chip", 3, "chip--kitten", "chip--alert", "chip--selected"], ["type", "button", 1, "chip", 3, "click"], [1, "chip__avatar", 3, "agent", "skin", "scale"], [1, "chip__name"], [1, "chip__status"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275elementStart(0, "den-scroll-strip", 1), \u0275\u0275repeaterCreate(1, DenRoster_For_2_Template, 7, 14, "button", 2, _forTrack04), \u0275\u0275elementEnd()), rf & 2 && (\u0275\u0275property("label", ctx.label()), \u0275\u0275advance(), \u0275\u0275repeater(ctx.entries()));
  }, dependencies: [DenAgentAvatar, DenScrollStrip], styles: ["[_nghost-%COMP%]{display:block;border-top:4px solid var(--%NS%den-ink);background:color-mix(in srgb,var(--%NS%den-ink) 12%,var(--%NS%den-paper))}.chip[_ngcontent-%COMP%]{display:inline-flex;gap:6px;align-items:center;padding:3px 8px 3px 4px;font:inherit;font-size:11px;color:var(--%NS%den-fg);background:var(--%NS%den-paper);border:2px solid var(--%NS%den-ink);box-shadow:2px 2px 0 var(--%NS%den-shadow);cursor:pointer}.chip[_ngcontent-%COMP%]:hover{translate:0 -1px}.chip[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%den-accent);outline-offset:1px}.chip.chip--kitten[_ngcontent-%COMP%]{font-size:10px;border-style:dashed;translate:0 2px}.chip.chip--alert[_ngcontent-%COMP%]{border-color:var(--%NS%den-accent);box-shadow:2px 2px 0 var(--%NS%den-accent)}.chip.chip--selected[_ngcontent-%COMP%]{color:var(--%NS%den-bubble-bg);background:var(--%NS%den-accent);border-color:var(--%NS%den-accent)}.chip__name[_ngcontent-%COMP%]{font-weight:700}.chip__status[_ngcontent-%COMP%]{opacity:.75}.chip--alert[_ngcontent-%COMP%]   .chip__status[_ngcontent-%COMP%]{font-weight:700;opacity:1}"] });
};
function spread(index) {
  if (index === 0) return 0;
  let step = Math.ceil(index / 2) * 30;
  return index % 2 === 1 ? step : -step;
}
function placeAgents(agents, skin) {
  let xBySlot = new Map(skin.stations.map((station2) => [station2.slot, station2.x])), xOf = (slot) => xBySlot.get(slot) ?? 50, occupancy = /* @__PURE__ */ new Map();
  return agents.map((agent) => {
    let slot = slotFor(agent), index = occupancy.get(slot) ?? 0;
    return occupancy.set(slot, index + 1), { agent, targetX: xOf(slot), originX: xOf(agent.parentAgentId ? "spawn" : "entrance"), offset: spread(index) };
  });
}
var _forTrack05 = ($index, $item) => $item.slot, _forTrack1 = ($index, $item) => $item.agent.agentId, _forTrack2 = ($index, $item) => $item.agentId;
function DenRoom_Conditional_7_For_2_Template(rf, ctx) {
  if (rf & 1 && \u0275\u0275element(0, "den-agent-avatar", 14), rf & 2) {
    let cat_r1 = ctx.$implicit, ctx_r1 = \u0275\u0275nextContext(2);
    \u0275\u0275property("agent", cat_r1)("skin", ctx_r1.skin())("scale", 1);
  }
}
function DenRoom_Conditional_7_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "span", 5), \u0275\u0275repeaterCreate(1, DenRoom_Conditional_7_For_2_Template, 1, 3, "den-agent-avatar", 14, _forTrack2), \u0275\u0275elementEnd()), rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(), \u0275\u0275repeater(ctx_r1.cats());
  }
}
function DenRoom_Conditional_10_Template(rf, ctx) {
  if (rf & 1 && \u0275\u0275text(0), rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275textInterpolate1(" \xB7 kittens ", ctx_r1.kittenCount(), " ");
  }
}
function DenRoom_Conditional_11_Template(rf, ctx) {
  if (rf & 1 && (\u0275\u0275elementStart(0, "span", 7), \u0275\u0275text(1), \u0275\u0275elementEnd()), rf & 2) {
    let ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275advance(), \u0275\u0275textInterpolate1("\xB7 \u{1F514} ", ctx_r1.waitingCount(), " waiting");
  }
}
function DenRoom_For_16_Template(rf, ctx) {
  if (rf & 1 && \u0275\u0275element(0, "den-pixel-sprite", 15), rf & 2) {
    let station_r3 = ctx.$implicit, ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275styleProp("left", station_r3.x, "%")("--%NS%lift", station_r3.lift ?? 0), \u0275\u0275property("art", station_r3.art)("palette", ctx_r1.skin().stationPalette)("scale", ctx_r1.stationScale);
  }
}
function DenRoom_For_18_Template(rf, ctx) {
  if (rf & 1) {
    let _r4 = \u0275\u0275getCurrentView();
    \u0275\u0275elementStart(0, "den-cat", 16), \u0275\u0275listener("picked", function($event) {
      \u0275\u0275restoreView(_r4);
      let ctx_r1 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r1.agentPicked.emit($event));
    }), \u0275\u0275elementEnd();
  }
  if (rf & 2) {
    let placement_r5 = ctx.$implicit, ctx_r1 = \u0275\u0275nextContext();
    \u0275\u0275property("agent", placement_r5.agent)("skin", ctx_r1.skin())("targetX", placement_r5.targetX)("originX", placement_r5.originX)("offset", placement_r5.offset)("selected", placement_r5.agent.agentId === ctx_r1.selectedAgentId())("stale", ctx_r1.staleAgentIds().has(placement_r5.agent.agentId));
  }
}
var DenRoom = class _DenRoom {
  room = input.required();
  skin = input.required();
  selectedAgentId = input(null);
  staleAgentIds = input(/* @__PURE__ */ new Set());
  agentPicked = output();
  expanded = model(true);
  stationScale = 5;
  cats = computed(() => this.room().agents.filter((agent) => !agent.parentAgentId));
  kittenCount = computed(() => this.room().agents.length - this.cats().length);
  waitingCount = computed(() => this.room().agents.filter((agent) => agent.activity === "waiting").length);
  placements = computed(() => placeAgents(this.room().agents, this.skin()));
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenRoom)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenRoom, selectors: [["den-room"]], inputs: { room: [1, "room"], skin: [1, "skin"], selectedAgentId: [1, "selectedAgentId"], staleAgentIds: [1, "staleAgentIds"], expanded: [1, "expanded"] }, outputs: { agentPicked: "agentPicked", expanded: "expandedChange" }, decls: 20, vars: 15, consts: [[1, "room"], [3, "expandedChange", "expanded"], ["denCollapsibleHeader", "", 1, "room__header"], ["aria-hidden", "true", 1, "room__chevron"], [1, "room__name"], ["aria-hidden", "true", 1, "room__avatars"], [1, "room__count"], [1, "room__waiting"], [1, "room__scene"], [1, "room__wall"], [1, "room__floor"], [1, "room__station", 3, "left", "--%NS%lift", "art", "palette", "scale"], [3, "agent", "skin", "targetX", "originX", "offset", "selected", "stale"], [3, "picked", "roomName", "agents", "skin", "selectedAgentId", "staleAgentIds"], [3, "agent", "skin", "scale"], [1, "room__station", 3, "art", "palette", "scale"], [3, "picked", "agent", "skin", "targetX", "originX", "offset", "selected", "stale"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275elementStart(0, "section", 0)(1, "den-collapsible", 1), \u0275\u0275twoWayListener("expandedChange", function($event) {
      return \u0275\u0275twoWayBindingSet(ctx.expanded, $event) || (ctx.expanded = $event), $event;
    }), \u0275\u0275elementStart(2, "span", 2)(3, "span", 3), \u0275\u0275text(4, "\u25BE"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(5, "span", 4), \u0275\u0275text(6), \u0275\u0275elementEnd(), \u0275\u0275conditionalCreate(7, DenRoom_Conditional_7_Template, 3, 0, "span", 5), \u0275\u0275elementStart(8, "span", 6), \u0275\u0275text(9), \u0275\u0275conditionalCreate(10, DenRoom_Conditional_10_Template, 1, 1), \u0275\u0275conditionalCreate(11, DenRoom_Conditional_11_Template, 2, 1, "span", 7), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(12, "div", 8), \u0275\u0275element(13, "div", 9)(14, "div", 10), \u0275\u0275repeaterCreate(15, DenRoom_For_16_Template, 1, 7, "den-pixel-sprite", 11, _forTrack05), \u0275\u0275repeaterCreate(17, DenRoom_For_18_Template, 1, 7, "den-cat", 12, _forTrack1), \u0275\u0275elementEnd(), \u0275\u0275elementStart(19, "den-roster", 13), \u0275\u0275listener("picked", function($event) {
      return ctx.agentPicked.emit($event);
    }), \u0275\u0275elementEnd()()()), rf & 2 && (\u0275\u0275advance(), \u0275\u0275twoWayProperty("expanded", ctx.expanded), \u0275\u0275advance(), \u0275\u0275classProp("room__header--alert", ctx.waitingCount() > 0), \u0275\u0275advance(), \u0275\u0275classProp("room__chevron--closed", !ctx.expanded()), \u0275\u0275advance(3), \u0275\u0275textInterpolate(ctx.room().name), \u0275\u0275advance(), \u0275\u0275conditional(ctx.expanded() ? -1 : 7), \u0275\u0275advance(2), \u0275\u0275textInterpolate1(" \u{1F408} ", ctx.cats().length, " "), \u0275\u0275advance(), \u0275\u0275conditional(ctx.kittenCount() ? 10 : -1), \u0275\u0275advance(), \u0275\u0275conditional(ctx.waitingCount() ? 11 : -1), \u0275\u0275advance(4), \u0275\u0275repeater(ctx.skin().stations), \u0275\u0275advance(2), \u0275\u0275repeater(ctx.placements()), \u0275\u0275advance(2), \u0275\u0275property("roomName", ctx.room().name)("agents", ctx.room().agents)("skin", ctx.skin())("selectedAgentId", ctx.selectedAgentId())("staleAgentIds", ctx.staleAgentIds()));
  }, dependencies: [DenAgentAvatar, DenCat, DenCollapsible, DenPixelSprite, DenRoster], styles: [".room[_ngcontent-%COMP%]{border:4px solid var(--%NS%den-ink);background:var(--%NS%den-paper);box-shadow:6px 6px 0 var(--%NS%den-shadow)}.room__header[_ngcontent-%COMP%]{display:flex;align-items:center;gap:10px;padding:6px 12px;color:var(--%NS%den-bar-fg);background:var(--%NS%den-ink)}.room__header.room__header--alert[_ngcontent-%COMP%]{background:color-mix(in srgb,var(--%NS%den-accent) 55%,var(--%NS%den-ink));animation:_ngcontent-%COMP%_room-alert 1s steps(2) infinite}.room__chevron[_ngcontent-%COMP%]{display:inline-block;font-size:12px;transition:rotate .15s steps(2)}.room__chevron.room__chevron--closed[_ngcontent-%COMP%]{rotate:-90deg}.room__name[_ngcontent-%COMP%]{font-size:14px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.room__avatars[_ngcontent-%COMP%]{display:flex;gap:4px;align-items:end}.room__count[_ngcontent-%COMP%]{margin-left:auto;font-size:12px;opacity:.8}.room__waiting[_ngcontent-%COMP%]{font-weight:700;opacity:1}@keyframes _ngcontent-%COMP%_room-alert{50%{background:var(--%NS%den-ink)}}@media(prefers-reduced-motion:reduce){.room__header--alert[_ngcontent-%COMP%]{animation:none}}.room__scene[_ngcontent-%COMP%]{--%NS%floor-height: 60px;position:relative;height:266px;min-width:720px;overflow:hidden}.room__wall[_ngcontent-%COMP%]{position:absolute;inset:0 0 var(--%NS%floor-height);background:repeating-linear-gradient(90deg,transparent 0 46px,var(--%NS%den-wall-line) 46px 48px),var(--%NS%den-wall)}.room__floor[_ngcontent-%COMP%]{position:absolute;inset:auto 0 0;height:var(--%NS%floor-height);background:repeating-linear-gradient(90deg,var(--%NS%den-floor) 0 62px,var(--%NS%den-floor-line) 62px 64px),var(--%NS%den-floor);border-top:4px solid var(--%NS%den-ink)}.room__station[_ngcontent-%COMP%]{position:absolute;bottom:calc(var(--%NS%floor-height) - 8px + var(--%NS%lift) * 5px);z-index:1;translate:-50% 0}"] });
};
function load3() {
  try {
    let raw = localStorage.getItem(COLLAPSED_ROOMS_STORAGE_KEY), ids = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id == "string") : []);
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
function save(ids) {
  try {
    localStorage.setItem(COLLAPSED_ROOMS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
  }
}
var CollapsedRooms = class _CollapsedRooms {
  ids = signal(load3());
  isCollapsed(roomId) {
    return this.ids().has(roomId);
  }
  setCollapsed(roomId, collapsed) {
    this.ids.update((ids) => {
      let next = new Set(ids);
      return collapsed ? next.add(roomId) : next.delete(roomId), save(next), next;
    });
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _CollapsedRooms)();
  };
  static \u0275prov = \u0275\u0275defineInjectable({ token: _CollapsedRooms, factory: _CollapsedRooms.\u0275fac, providedIn: "root" });
};
var _forTrack06 = ($index, $item) => $item.id;
function DenWorld_Conditional_0_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "p", 0), \u0275\u0275text(1, " The collector is napping. Wake it up: "), \u0275\u0275elementStart(2, "code"), \u0275\u0275text(3, "npm run dev:collector"), \u0275\u0275elementEnd()());
}
function DenWorld_For_2_Template(rf, ctx) {
  if (rf & 1) {
    let _r2 = \u0275\u0275getCurrentView();
    \u0275\u0275elementStart(0, "den-room", 2), \u0275\u0275listener("expandedChange", function($event) {
      let room_r3 = \u0275\u0275restoreView(_r2).$implicit, ctx_r0 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r0.collapsedRooms.setCollapsed(room_r3.id, !$event));
    })("agentPicked", function($event) {
      \u0275\u0275restoreView(_r2);
      let ctx_r0 = \u0275\u0275nextContext();
      return \u0275\u0275resetView(ctx_r0.agentPicked.emit($event));
    }), \u0275\u0275elementEnd();
  }
  if (rf & 2) {
    let room_r3 = ctx.$implicit, ctx_r0 = \u0275\u0275nextContext();
    \u0275\u0275property("room", room_r3)("skin", ctx_r0.skin)("selectedAgentId", ctx_r0.selectedAgentId())("staleAgentIds", ctx_r0.staleIds())("expanded", !ctx_r0.collapsedRooms.isCollapsed(room_r3.id));
  }
}
function DenWorld_ForEmpty_3_Conditional_0_Template(rf, ctx) {
  rf & 1 && (\u0275\u0275elementStart(0, "p", 3), \u0275\u0275text(1, " No cats yet. Start a Claude Code session with the plugin, or summon fake ones: "), \u0275\u0275elementStart(2, "code"), \u0275\u0275text(3, "npm run dev:mock"), \u0275\u0275elementEnd()());
}
function DenWorld_ForEmpty_3_Template(rf, ctx) {
  if (rf & 1 && \u0275\u0275conditionalCreate(0, DenWorld_ForEmpty_3_Conditional_0_Template, 4, 0, "p", 3), rf & 2) {
    let ctx_r0 = \u0275\u0275nextContext();
    \u0275\u0275conditional(ctx_r0.status() === "online" ? 0 : -1);
  }
}
var DenWorld = class _DenWorld {
  store = inject2(AgentStore);
  selectedAgentId = input(null);
  agentPicked = output();
  collapsedRooms = inject2(CollapsedRooms);
  skin = catsSkin;
  status = this.store.status;
  staleIds = this.store.staleIds;
  rooms = computed(() => groupIntoRooms(this.store.visible()));
  constructor() {
    this.store.connect();
  }
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenWorld)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenWorld, selectors: [["den-world"]], inputs: { selectedAgentId: [1, "selectedAgentId"] }, outputs: { agentPicked: "agentPicked" }, decls: 4, vars: 2, consts: [[1, "world__notice", "world__notice--offline"], [3, "room", "skin", "selectedAgentId", "staleAgentIds", "expanded"], [3, "expandedChange", "agentPicked", "room", "skin", "selectedAgentId", "staleAgentIds", "expanded"], [1, "world__notice"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275conditionalCreate(0, DenWorld_Conditional_0_Template, 4, 0, "p", 0), \u0275\u0275repeaterCreate(1, DenWorld_For_2_Template, 1, 5, "den-room", 1, _forTrack06, false, DenWorld_ForEmpty_3_Template, 1, 1)), rf & 2 && (\u0275\u0275conditional(ctx.status() === "offline" ? 0 : -1), \u0275\u0275advance(), \u0275\u0275repeater(ctx.rooms()));
  }, dependencies: [DenRoom], styles: ["[_nghost-%COMP%]{display:grid;gap:28px;overflow-x:auto;padding:4px 10px 10px 4px}.world__notice[_ngcontent-%COMP%]{padding:12px 16px;font-size:14px;border:3px dashed var(--%NS%den-ink)}.world__notice[_ngcontent-%COMP%]   code[_ngcontent-%COMP%]{padding:1px 6px;color:var(--%NS%den-bubble-bg);background:var(--%NS%den-bubble-fg)}.world__notice--offline[_ngcontent-%COMP%]{border-style:solid;border-color:var(--%NS%den-accent)}"] });
};
var DenPage = class _DenPage {
  selection = inject2(AgentSelection);
  static \u0275fac = function(__ngFactoryType__) {
    return new (__ngFactoryType__ || _DenPage)();
  };
  static \u0275cmp = \u0275\u0275defineComponent({ type: _DenPage, selectors: [["den-den-page"]], decls: 13, vars: 4, consts: [[1, "page"], [1, "page__header"], [1, "page__title"], [1, "page__subtitle"], [1, "page__tools"], [3, "agentPicked", "selectedAgentId"], [3, "closed", "agentId"]], template: function(rf, ctx) {
    rf & 1 && (\u0275\u0275elementStart(0, "main", 0)(1, "header", 1)(2, "div")(3, "h1", 2), \u0275\u0275text(4, "agent-den"), \u0275\u0275elementEnd(), \u0275\u0275elementStart(5, "p", 3), \u0275\u0275text(6, "where your agents nap between tool calls"), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(7, "div", 4), \u0275\u0275element(8, "den-hidden-cats")(9, "den-alert-toggles"), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(10, "den-world", 5), \u0275\u0275listener("agentPicked", function($event) {
      return ctx.selection.toggle($event);
    }), \u0275\u0275elementEnd()(), \u0275\u0275elementStart(11, "den-agent-panel", 6), \u0275\u0275listener("closed", function() {
      return ctx.selection.select(null);
    }), \u0275\u0275elementEnd(), \u0275\u0275element(12, "den-dismiss-undo")), rf & 2 && (\u0275\u0275classProp("page--with-panel", ctx.selection.agentId()), \u0275\u0275advance(10), \u0275\u0275property("selectedAgentId", ctx.selection.agentId()), \u0275\u0275advance(), \u0275\u0275property("agentId", ctx.selection.agentId()));
  }, dependencies: [DenAgentPanel, DenAlertToggles, DenDismissUndo, DenHiddenCats, DenWorld], styles: [".page[_ngcontent-%COMP%]{display:grid;gap:24px;max-width:1200px;margin-inline:auto;padding:24px 16px 48px;transition:padding-right .18s steps(3)}.page.page--with-panel[_ngcontent-%COMP%]{padding-right:min(496px,50vw)}.page__header[_ngcontent-%COMP%]{display:flex;flex-wrap:wrap;gap:12px;align-items:end;justify-content:space-between}.page__title[_ngcontent-%COMP%]{font-size:28px;letter-spacing:.08em}.page__subtitle[_ngcontent-%COMP%]{font-size:13px;opacity:.7}.page__tools[_ngcontent-%COMP%]{display:flex;flex-wrap:wrap;gap:8px;align-items:center}"] });
};
var routes = [{ path: "", component: DenPage, title: "agent-den" }, { path: "**", redirectTo: "" }];
var appConfig = { providers: [provideBrowserGlobalErrorListeners(), provideRouter(routes, withComponentInputBinding()), provideAppInitializer(() => inject2(AgentAlerts).start())] };
bootstrapApplication(App, appConfig).catch((error) => {
  console.error(error);
});
