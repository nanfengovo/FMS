using Xunit;

// Disable parallel test execution to prevent TCP port contention (Modbus simulated server) and thread pool starvation
[assembly: CollectionBehavior(DisableTestParallelization = true)]
